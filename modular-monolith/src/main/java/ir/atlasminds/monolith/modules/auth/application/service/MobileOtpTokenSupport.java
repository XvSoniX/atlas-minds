package ir.atlasminds.monolith.modules.auth.application.service;

import ir.atlasminds.monolith.modules.auth.persistence.entity.PasswordResetTokenEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.UserEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.PasswordResetTokenRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class MobileOtpTokenSupport {

    private final PasswordResetTokenRepository tokenRepository;
    private final PasswordResetRateLimiter rateLimiter;
    private final SecureRandom secureRandom = new SecureRandom();

    @Autowired(required = false)
    private OtpSender otpSender;

    @Value("${atlasminds.auth.otp.development-enabled:false}")
    private boolean developmentOtp;

    @Value("${atlasminds.auth.otp.development-code:12345}")
    private String developmentCode = "12345";

    public String requireValidMobile(String rawMobile) {
        String mobile = normalizeDigits(rawMobile);
        if (mobile == null || !mobile.matches("09[0-9]{9}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A valid Iranian mobile number is required");
        }
        return mobile;
    }

    public boolean allowRate(String key) {
        return rateLimiter.allow(key);
    }

    public void issue(String purpose, String mobile, UserEntity user) {
        Instant now = Instant.now();
        tokenRepository.consumeActiveByUserId(user.getId(), now);
        String code = developmentOtp
                ? developmentCode
                : String.format(Locale.ROOT, "%06d", secureRandom.nextInt(1_000_000));
        tokenRepository.saveAndFlush(PasswordResetTokenEntity.issue(
                user,
                hash(purpose + ":" + mobile + ":" + code),
                now.plusSeconds(300),
                now
        ));
        if (otpSender != null) {
            otpSender.send(mobile, code);
        }
    }

    public Optional<UserEntity> verify(String purpose, String rawMobile, String rawCode) {
        String mobile = normalizeDigits(rawMobile);
        String code = normalizeDigits(rawCode);
        if (mobile == null || !mobile.matches("09[0-9]{9}") || code == null || code.isEmpty()) {
            return Optional.empty();
        }
        PasswordResetTokenEntity token = tokenRepository
                .findByTokenHashForUpdate(hash(purpose + ":" + mobile + ":" + code))
                .orElse(null);
        Instant now = Instant.now();
        if (token == null || token.getUsedAt() != null || !token.getExpiresAt().isAfter(now)) {
            return Optional.empty();
        }
        UserEntity user = token.getUser();
        if (!AccountStatusRules.canAuthenticate(user)) {
            token.setUsedAt(now);
            return Optional.empty();
        }
        token.setUsedAt(now);
        return Optional.of(user);
    }

    public static String normalizeDigits(String input) {
        if (input == null) return null;
        StringBuilder out = new StringBuilder();
        for (char c : input.trim().toCharArray()) {
            if (c >= '۰' && c <= '۹') out.append((char) ('0' + (c - '۰')));
            else if (c >= '٠' && c <= '٩') out.append((char) ('0' + (c - '٠')));
            else out.append(c);
        }
        return out.toString();
    }

    private String hash(String raw) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is not available", exception);
        }
    }
}
