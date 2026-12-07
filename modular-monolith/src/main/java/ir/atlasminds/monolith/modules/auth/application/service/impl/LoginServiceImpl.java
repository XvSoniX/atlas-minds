package ir.atlasminds.monolith.modules.auth.application.service.impl;

import ir.atlasminds.monolith.modules.auth.persistence.entity.CredentialEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.UserEntity;
import ir.atlasminds.monolith.modules.auth.domain.enums.AccountStatusEnum;
import ir.atlasminds.monolith.modules.auth.domain.enums.IdentifierTypeEnum;
import ir.atlasminds.monolith.modules.auth.application.dto.LoginRequestDTO;
import ir.atlasminds.monolith.modules.auth.application.dto.LoginResponseDTO;
import ir.atlasminds.monolith.modules.auth.application.exception.AuthenticationFailedException;
import ir.atlasminds.monolith.modules.auth.application.exception.TooManyRequestsException;
import ir.atlasminds.monolith.modules.auth.persistence.repository.CredentialRepository;
import ir.atlasminds.monolith.modules.auth.application.security.AccessToken;
import ir.atlasminds.monolith.modules.auth.application.security.JwtAccessTokenGenerator;
import ir.atlasminds.monolith.modules.auth.application.service.AccountStatusRules;
import ir.atlasminds.monolith.modules.auth.application.service.IdentifierNormalizer;
import ir.atlasminds.monolith.modules.auth.application.service.IssuedRefreshToken;
import ir.atlasminds.monolith.modules.auth.application.service.LoginService;
import ir.atlasminds.monolith.modules.auth.application.service.MobileOtpTokenSupport;
import ir.atlasminds.monolith.modules.auth.application.service.RefreshTokenService;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class LoginServiceImpl implements LoginService {

    private final CredentialRepository credentialRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtAccessTokenGenerator jwtAccessTokenGenerator;
    private final RefreshTokenService refreshTokenService;
    private String dummyPasswordHash;

    @Autowired(required = false)
    private MobileOtpTokenSupport otpSupport;

    /**
     * Encodes a random secret so a missing identifier still pays the Argon2 cost.
     */
    @PostConstruct
    void initializeDummyPasswordHash() {
        dummyPasswordHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    @Override
    @Transactional
    public LoginResponseDTO login(LoginRequestDTO request) {
        IdentifierTypeEnum identifierType = request.identifierType();
        String identifier = IdentifierNormalizer.normalize(request.identifier(), identifierType);
        CredentialEntity credential = credentialRepository
                .findByIdentifierTypeAndIdentifier(identifierType, identifier)
                .orElse(null);

        String passwordHash = credential == null
                ? dummyPasswordHash
                : credential.getPasswordHash();

        boolean passwordMatches = passwordMatches(request.password(), passwordHash);

        if (credential == null || !passwordMatches || !AccountStatusRules.canAuthenticate(credential.getUser())) {
            if (credential == null || !passwordMatches) {
                log.warn("Authentication failed for identifier type {}", identifierType);
            } else {
                log.warn(
                        "Authentication rejected for user {} because the account status is {}",
                        credential.getUser().getId(),
                        credential.getUser().getStatus()
                );
            }
            throw new AuthenticationFailedException();
        }

        return issueTokens(credential.getUser(), identifier, identifierType);
    }

    @Override
    @Transactional
    public void requestLoginOtp(String rawMobile) {
        if (otpSupport == null) return;
        String mobile = otpSupport.requireValidMobile(rawMobile);
        if (!otpSupport.allowRate("login:" + mobile)) {
            throw new TooManyRequestsException();
        }
        CredentialEntity credential = credentialRepository
                .findByIdentifierTypeAndIdentifier(IdentifierTypeEnum.USERNAME, mobile)
                .orElse(null);
        if (credential == null || !AccountStatusRules.canAuthenticate(credential.getUser())) {
            return;
        }
        otpSupport.issue("login", mobile, credential.getUser());
    }

    @Override
    @Transactional(noRollbackFor = AuthenticationFailedException.class)
    public LoginResponseDTO loginWithOtp(String rawMobile, String rawCode) {
        if (otpSupport == null) {
            throw new AuthenticationFailedException();
        }
        String mobile = otpSupport.requireValidMobile(rawMobile);
        UserEntity user = otpSupport.verify("login", mobile, rawCode)
                .orElseThrow(AuthenticationFailedException::new);
        CredentialEntity credential = credentialRepository
                .findByIdentifierTypeAndIdentifier(IdentifierTypeEnum.USERNAME, mobile)
                .orElseThrow(AuthenticationFailedException::new);
        Instant now = Instant.now();
        if (!Boolean.TRUE.equals(credential.getVerified())) {
            credential.setVerified(true);
            credential.assignUpdatedAt(now);
        }
        if (user.getStatus() == AccountStatusEnum.PENDING_VERIFICATION) {
            user.setStatus(AccountStatusEnum.ACTIVE);
            user.assignUpdatedAt(now);
        }
        log.info("User {} authenticated via OTP", user.getId());
        return issueTokens(user, mobile, IdentifierTypeEnum.USERNAME);
    }

    private LoginResponseDTO issueTokens(UserEntity user, String identifier, IdentifierTypeEnum identifierType) {
        log.info("User {} authenticated", user.getId());
        AccessToken accessToken = jwtAccessTokenGenerator.generate(user.getId());
        IssuedRefreshToken refreshToken = refreshTokenService.issue(user);
        return new LoginResponseDTO(
                user.getId(),
                identifier,
                identifierType,
                user.getStatus(),
                accessToken.value(),
                "Bearer",
                accessToken.expiresAt(),
                accessToken.expiresInSeconds(),
                refreshToken.value(),
                refreshToken.expiresAt()
        );
    }

    private boolean passwordMatches(String rawPassword, String passwordHash) {
        try {
            return passwordEncoder.matches(rawPassword, passwordHash);
        } catch (IllegalArgumentException exception) {
            log.debug("Stored password hash could not be verified");
            return false;
        }
    }
}
