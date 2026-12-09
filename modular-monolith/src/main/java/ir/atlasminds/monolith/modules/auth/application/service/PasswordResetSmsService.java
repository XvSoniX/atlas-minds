package ir.atlasminds.monolith.modules.auth.application.service;

import ir.atlasminds.monolith.modules.auth.application.dto.PasswordResetSmsConfirm;
import ir.atlasminds.monolith.modules.auth.application.dto.PasswordResetSmsRequest;
import ir.atlasminds.monolith.modules.auth.application.exception.PasswordResetFailedException;
import ir.atlasminds.monolith.modules.auth.application.exception.TooManyRequestsException;
import ir.atlasminds.monolith.modules.auth.domain.enums.IdentifierTypeEnum;
import ir.atlasminds.monolith.modules.auth.persistence.entity.CredentialEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.PasswordResetOtpEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.CredentialRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.PasswordResetOtpRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.PasswordResetTokenRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleApplicationRepository;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Slf4j
public class PasswordResetSmsService {
    private final CredentialRepository credentials;
    private final PasswordResetOtpRepository otps;
    private final PasswordResetTokenRepository resetTokens;
    private final RoleApplicationRepository applications;
    private final PasswordResetRateLimiter rateLimiter;
    private final PasswordEncoder encoder;
    private final OtpSender sender;
    private final RefreshTokenService refreshTokens;
    private final SecureRandom random = new SecureRandom();

    @Transactional
    public void request(PasswordResetSmsRequest request) {
        String email = IdentifierNormalizer.normalize(request.email(), IdentifierTypeEnum.EMAIL);
        if (!rateLimiter.allow("sms-request:" + email)) throw new TooManyRequestsException();
        CredentialEntity credential = credentials.findByIdentifierTypeAndIdentifier(IdentifierTypeEnum.EMAIL, email).orElse(null);
        if (credential == null || !AccountStatusRules.canAuthenticate(credential.getUser())
                || !applications.existsByUserIdAndMobileAndMobileVerifiedTrue(credential.getUser().getId(), request.mobile())) return;

        Instant now = Instant.now();
        PasswordResetOtpEntity otp = otps.findLocked(credential.getUser().getId()).orElseGet(PasswordResetOtpEntity::new);
        String code = String.format(Locale.ROOT, "%06d", random.nextInt(1_000_000));
        otp.setUserId(credential.getUser().getId());
        otp.setMobile(request.mobile());
        otp.setCodeHash(encoder.encode(code));
        otp.setExpiresAt(now.plusSeconds(300));
        otp.setAttempts(0);
        otps.saveAndFlush(otp);
        sender.send(request.mobile(), code);
        log.info("Password reset SMS queued for user {}", credential.getUser().getId());
    }

    @Transactional(noRollbackFor = PasswordResetFailedException.class)
    public void reset(PasswordResetSmsConfirm request) {
        String email = IdentifierNormalizer.normalize(request.email(), IdentifierTypeEnum.EMAIL);
        CredentialEntity credential = credentials.findByIdentifierTypeAndIdentifier(IdentifierTypeEnum.EMAIL, email).orElse(null);
        if (credential == null || !AccountStatusRules.canAuthenticate(credential.getUser())) throw new PasswordResetFailedException();
        PasswordResetOtpEntity otp = otps.findLocked(credential.getUser().getId()).orElse(null);
        if (otp == null || otp.getAttempts() >= 5 || !otp.getExpiresAt().isAfter(Instant.now())
                || !otp.getMobile().equals(request.mobile())
                || !applications.existsByUserIdAndMobileAndMobileVerifiedTrue(credential.getUser().getId(), request.mobile())) {
            throw new PasswordResetFailedException();
        }
        otp.setAttempts(otp.getAttempts() + 1);
        if (!encoder.matches(request.code(), otp.getCodeHash())) throw new PasswordResetFailedException();
        List<CredentialEntity> userCredentials = credentials.findByUser_Id(credential.getUser().getId());
        if (userCredentials.isEmpty()) throw new PasswordResetFailedException();
        Instant now = Instant.now();
        String encoded = encoder.encode(request.newPassword());
        for (CredentialEntity userCredential : userCredentials) {
            userCredential.assignPasswordHash(encoded);
            userCredential.assignUpdatedAt(now);
        }
        otps.delete(otp);
        resetTokens.consumeActiveByUserId(credential.getUser().getId(), now);
        refreshTokens.logoutAll(credential.getUser().getId());
        log.info("Password reset by SMS completed for user {}", credential.getUser().getId());
    }
}
