package ir.atlasminds.monolith.modules.auth.application.service.impl;

import ir.atlasminds.monolith.modules.auth.application.config.PasswordResetProperties;
import ir.atlasminds.monolith.modules.auth.persistence.entity.CredentialEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.PasswordResetTokenEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.UserEntity;
import ir.atlasminds.monolith.modules.auth.domain.enums.IdentifierTypeEnum;
import ir.atlasminds.monolith.modules.auth.application.dto.ChangePasswordRequestDTO;
import ir.atlasminds.monolith.modules.auth.application.dto.ForgotPasswordRequestDTO;
import ir.atlasminds.monolith.modules.auth.application.dto.ResetPasswordRequestDTO;
import ir.atlasminds.monolith.modules.auth.application.exception.AuthenticationFailedException;
import ir.atlasminds.monolith.modules.auth.application.exception.PasswordResetFailedException;
import ir.atlasminds.monolith.modules.auth.application.exception.TooManyRequestsException;
import ir.atlasminds.monolith.modules.auth.persistence.repository.CredentialRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.PasswordResetTokenRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.PasswordResetOtpRepository;
import ir.atlasminds.monolith.modules.auth.application.service.AccountStatusRules;
import ir.atlasminds.monolith.modules.auth.application.service.IdentifierNormalizer;
import ir.atlasminds.monolith.modules.auth.application.service.OtpSender;
import ir.atlasminds.monolith.modules.auth.application.service.PasswordResetNotifier;
import ir.atlasminds.monolith.modules.auth.application.service.PasswordResetRateLimiter;
import ir.atlasminds.monolith.modules.auth.application.service.PasswordService;
import ir.atlasminds.monolith.modules.auth.application.service.RefreshTokenService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PasswordServiceImpl implements PasswordService {

    private static final int TOKEN_BYTES = 32;

    private final CredentialRepository credentialRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final PasswordResetOtpRepository passwordResetOtpRepository;
    private final PasswordEncoder passwordEncoder;
    private final RefreshTokenService refreshTokenService;
    private final PasswordResetNotifier passwordResetNotifier;
    private final PasswordResetProperties passwordResetProperties;
    private final PasswordResetRateLimiter passwordResetRateLimiter;
    private final SecureRandom secureRandom = new SecureRandom();

    @Autowired(required = false)
    private OtpSender otpSender;

    @Value("${atlasminds.auth.otp.development-enabled:false}")
    private boolean developmentOtp;

    @Value("${atlasminds.auth.otp.development-code:12345}")
    private String developmentCode = "12345";

    @Override
    @Transactional
    public void changePassword(UUID userId, ChangePasswordRequestDTO request) {
        List<CredentialEntity> credentials = credentialRepository.findByUser_Id(userId);
        if (credentials.isEmpty() || !matchesCurrentPassword(credentials, request.currentPassword())) {
            log.warn("Password change rejected for user {}", userId);
            throw new AuthenticationFailedException();
        }

        Instant now = Instant.now();
        String encoded = passwordEncoder.encode(request.newPassword());
        for (CredentialEntity credential : credentials) {
            credential.assignPasswordHash(encoded);
            credential.assignUpdatedAt(now);
        }
        refreshTokenService.logoutAll(userId);
        passwordResetOtpRepository.deleteById(userId);
        log.info("Password changed for user {}", userId);
    }

    @Override
    @Transactional
    public void requestReset(ForgotPasswordRequestDTO request) {
        String email = IdentifierNormalizer.normalize(request.email(), IdentifierTypeEnum.EMAIL);
        if (!passwordResetRateLimiter.allow(email)) {
            log.warn("Password reset request rejected because the rate limit was exceeded");
            throw new TooManyRequestsException();
        }

        CredentialEntity credential = credentialRepository
                .findByIdentifierTypeAndIdentifier(IdentifierTypeEnum.EMAIL, email)
                .orElse(null);
        if (credential == null || !AccountStatusRules.canAuthenticate(credential.getUser())) {
            log.debug("Password reset request ignored");
            return;
        }

        UserEntity user = credential.getUser();
        Instant now = Instant.now();
        passwordResetTokenRepository.consumeActiveByUserId(user.getId(), now);

        String rawToken = rawToken();
        passwordResetTokenRepository.saveAndFlush(PasswordResetTokenEntity.issue(
                user,
                hash(rawToken),
                now.plus(passwordResetProperties.getTtl()),
                now
        ));
        passwordResetNotifier.notify(email, rawToken);
        log.info("Issued password reset token for user {}", user.getId());
    }

    @Override
    @Transactional(noRollbackFor = PasswordResetFailedException.class)
    public void resetPassword(ResetPasswordRequestDTO request) {
        PasswordResetTokenEntity token = passwordResetTokenRepository
                .findByTokenHashForUpdate(hash(request.token()))
                .orElse(null);
        Instant now = Instant.now();
        if (token == null || token.getUsedAt() != null || !token.getExpiresAt().isAfter(now)) {
            log.warn("Password reset rejected because the token is missing, expired, or already used");
            throw new PasswordResetFailedException();
        }

        UserEntity user = token.getUser();
        if (!AccountStatusRules.canAuthenticate(user)) {
            token.setUsedAt(now);
            log.warn("Password reset rejected for user {} because the account cannot authenticate", user.getId());
            throw new PasswordResetFailedException();
        }

        List<CredentialEntity> credentials = credentialRepository.findByUser_Id(user.getId());
        if (credentials.isEmpty()) {
            token.setUsedAt(now);
            log.warn("Password reset rejected for user {} because no credential exists", user.getId());
            throw new PasswordResetFailedException();
        }

        String encoded = passwordEncoder.encode(request.newPassword());
        for (CredentialEntity credential : credentials) {
            credential.assignPasswordHash(encoded);
            credential.assignUpdatedAt(now);
        }
        token.setUsedAt(now);
        passwordResetTokenRepository.consumeActiveByUserIdExcept(user.getId(), token.getId(), now);
        passwordResetOtpRepository.deleteById(user.getId());
        refreshTokenService.logoutAll(user.getId());
        log.info("Password reset completed for user {}", user.getId());
    }

    @Override
    @Transactional
    public void requestMobileOtpReset(String rawMobile) {
        String mobile = normalizeDigits(rawMobile);
        if (mobile == null || !mobile.matches("09[0-9]{9}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A valid Iranian mobile number is required");
        }
        if (!passwordResetRateLimiter.allow("otp:" + mobile)) {
            throw new TooManyRequestsException();
        }
        CredentialEntity credential = credentialRepository
                .findByIdentifierTypeAndIdentifier(IdentifierTypeEnum.USERNAME, mobile)
                .orElse(null);
        if (credential == null || !AccountStatusRules.canAuthenticate(credential.getUser())) {
            return;
        }
        UserEntity user = credential.getUser();
        Instant now = Instant.now();
        passwordResetTokenRepository.consumeActiveByUserId(user.getId(), now);
        String code = developmentOtp
                ? developmentCode
                : String.format(java.util.Locale.ROOT, "%06d", secureRandom.nextInt(1_000_000));
        passwordResetTokenRepository.saveAndFlush(PasswordResetTokenEntity.issue(
                user,
                hash("otp:" + mobile + ":" + code),
                now.plusSeconds(300),
                now
        ));
        if (otpSender != null) {
            otpSender.sendPasswordReset(mobile, code);
        }
        log.info("Issued mobile OTP password reset for user {}", user.getId());
    }

    @Override
    @Transactional(noRollbackFor = PasswordResetFailedException.class)
    public void resetPasswordWithMobileOtp(String rawMobile, String rawCode, String newPassword) {
        String mobile = normalizeDigits(rawMobile);
        String code = normalizeDigits(rawCode);
        if (mobile == null || !mobile.matches("09[0-9]{9}") || code == null || code.isEmpty()) {
            throw new PasswordResetFailedException();
        }
        PasswordResetTokenEntity token = passwordResetTokenRepository
                .findByTokenHashForUpdate(hash("otp:" + mobile + ":" + code))
                .orElse(null);
        Instant now = Instant.now();
        if (token == null || token.getUsedAt() != null || !token.getExpiresAt().isAfter(now)) {
            throw new PasswordResetFailedException();
        }
        UserEntity user = token.getUser();
        if (!AccountStatusRules.canAuthenticate(user)) {
            token.setUsedAt(now);
            throw new PasswordResetFailedException();
        }
        List<CredentialEntity> credentials = credentialRepository.findByUser_Id(user.getId());
        if (credentials.isEmpty()) {
            token.setUsedAt(now);
            throw new PasswordResetFailedException();
        }
        String encoded = passwordEncoder.encode(newPassword);
        for (CredentialEntity credential : credentials) {
            credential.assignPasswordHash(encoded);
            credential.assignUpdatedAt(now);
        }
        token.setUsedAt(now);
        passwordResetTokenRepository.consumeActiveByUserIdExcept(user.getId(), token.getId(), now);
        refreshTokenService.logoutAll(user.getId());
        log.info("Mobile OTP password reset completed for user {}", user.getId());
    }

    private String normalizeDigits(String input) {
        if (input == null) return null;
        StringBuilder out = new StringBuilder();
        for (char c : input.trim().toCharArray()) {
            if (c >= '۰' && c <= '۹') out.append((char) ('0' + (c - '۰')));
            else if (c >= '٠' && c <= '٩') out.append((char) ('0' + (c - '٠')));
            else out.append(c);
        }
        return out.toString();
    }

    private boolean matchesCurrentPassword(List<CredentialEntity> credentials, String currentPassword) {
        for (CredentialEntity credential : credentials) {
            if (passwordMatches(currentPassword, credential.getPasswordHash())) {
                return true;
            }
        }
        return false;
    }

    private boolean passwordMatches(String rawPassword, String passwordHash) {
        try {
            return passwordEncoder.matches(rawPassword, passwordHash);
        } catch (IllegalArgumentException exception) {
            log.debug("Stored password hash could not be verified");
            return false;
        }
    }

    private String rawToken() {
        byte[] bytes = new byte[TOKEN_BYTES];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String hash(String rawToken) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            log.error("SHA-256 is not available", exception);
            throw new IllegalStateException("SHA-256 is not available", exception);
        }
    }
}
