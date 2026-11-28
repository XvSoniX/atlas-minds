package ir.atlasminds.auth.service.impl;

import ir.atlasminds.auth.domain.entity.CredentialEntity;
import ir.atlasminds.auth.domain.entity.UserEntity;
import ir.atlasminds.auth.domain.enums.IdentifierTypeEnum;
import ir.atlasminds.auth.dto.LoginRequestDTO;
import ir.atlasminds.auth.dto.LoginResponseDTO;
import ir.atlasminds.auth.exception.AuthenticationFailedException;
import ir.atlasminds.auth.repository.CredentialRepository;
import ir.atlasminds.auth.security.AccessToken;
import ir.atlasminds.auth.security.JwtAccessTokenGenerator;
import ir.atlasminds.auth.service.AccountStatusRules;
import ir.atlasminds.auth.service.IdentifierNormalizer;
import ir.atlasminds.auth.service.IssuedRefreshToken;
import ir.atlasminds.auth.service.LoginService;
import ir.atlasminds.auth.service.RefreshTokenService;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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

        UserEntity user = credential.getUser();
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
