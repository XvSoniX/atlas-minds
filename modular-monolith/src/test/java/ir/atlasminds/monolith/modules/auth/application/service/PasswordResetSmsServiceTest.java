package ir.atlasminds.monolith.modules.auth.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import ir.atlasminds.monolith.modules.auth.application.dto.PasswordResetSmsConfirm;
import ir.atlasminds.monolith.modules.auth.application.dto.PasswordResetSmsRequest;
import ir.atlasminds.monolith.modules.auth.application.exception.PasswordResetFailedException;
import ir.atlasminds.monolith.modules.auth.domain.enums.AccountStatusEnum;
import ir.atlasminds.monolith.modules.auth.domain.enums.IdentifierTypeEnum;
import ir.atlasminds.monolith.modules.auth.persistence.entity.CredentialEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.PasswordResetOtpEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.UserEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.CredentialRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.PasswordResetOtpRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.PasswordResetTokenRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleApplicationRepository;
import java.time.Instant;
import java.util.Optional;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class PasswordResetSmsServiceTest {
    @Mock CredentialRepository credentials;
    @Mock PasswordResetOtpRepository otps;
    @Mock PasswordResetTokenRepository resetTokens;
    @Mock RoleApplicationRepository applications;
    @Mock PasswordResetRateLimiter rateLimiter;
    @Mock PasswordEncoder encoder;
    @Mock OtpSender sender;
    @Mock RefreshTokenService refreshTokens;
    @InjectMocks PasswordResetSmsService service;

    @Test
    void sendsCodeToVerifiedMobileLogin() {
        UserEntity user = UserEntity.create(AccountStatusEnum.ACTIVE, Instant.now());
        UUID userId = UUID.randomUUID();
        ReflectionTestUtils.setField(user, "id", userId);
        CredentialEntity credential = CredentialEntity.create(user, "09123456789", IdentifierTypeEnum.USERNAME, "hash", true, Instant.now());
        when(rateLimiter.allow("sms-request:09123456789")).thenReturn(true);
        when(credentials.findByIdentifierTypeAndIdentifier(IdentifierTypeEnum.USERNAME, "09123456789")).thenReturn(Optional.of(credential));
        when(encoder.encode(any())).thenReturn("encoded-code");

        service.request(new PasswordResetSmsRequest(null, "09123456789"));

        verify(otps).saveAndFlush(any(PasswordResetOtpEntity.class));
        verify(sender).sendPasswordReset(eq("09123456789"), any());
    }

    @Test
    void refusesUnverifiedMobileLogin() {
        UserEntity user = UserEntity.create(AccountStatusEnum.ACTIVE, Instant.now());
        ReflectionTestUtils.setField(user, "id", UUID.randomUUID());
        CredentialEntity credential = CredentialEntity.create(user, "09123456789", IdentifierTypeEnum.USERNAME, "hash", false, Instant.now());
        when(rateLimiter.allow("sms-request:09123456789")).thenReturn(true);
        when(credentials.findByIdentifierTypeAndIdentifier(IdentifierTypeEnum.USERNAME, "09123456789")).thenReturn(Optional.of(credential));

        service.request(new PasswordResetSmsRequest(null, "09123456789"));

        verify(sender, never()).sendPasswordReset(any(), any());
    }

    @Test
    void doesNotSendToUnverifiedMobile() {
        CredentialEntity credential = credential();
        when(rateLimiter.allow("sms-request:09123456789")).thenReturn(true);
        when(credentials.findByIdentifierTypeAndIdentifier(IdentifierTypeEnum.EMAIL, "user@example.com")).thenReturn(Optional.of(credential));
        service.request(new PasswordResetSmsRequest("user@example.com", "09123456789"));
        verify(sender, never()).sendPasswordReset(any(), any());
        verify(otps, never()).saveAndFlush(any());
    }

    @Test
    void incrementsAttemptsForIncorrectCode() {
        CredentialEntity credential = credential();
        UUID userId = credential.getUser().getId();
        PasswordResetOtpEntity otp = new PasswordResetOtpEntity();
        otp.setMobile("09123456789");
        otp.setCodeHash("stored-hash");
        otp.setExpiresAt(Instant.now().plusSeconds(60));
        when(credentials.findByIdentifierTypeAndIdentifier(IdentifierTypeEnum.EMAIL, "user@example.com")).thenReturn(Optional.of(credential));
        when(otps.findLocked(userId)).thenReturn(Optional.of(otp));
        when(applications.existsByUserIdAndMobileAndMobileVerifiedTrue(userId, "09123456789")).thenReturn(true);
        when(encoder.matches("123456", "stored-hash")).thenReturn(false);
        assertThatThrownBy(() -> service.reset(new PasswordResetSmsConfirm("user@example.com", "09123456789", "123456", "new-password")))
                .isInstanceOf(PasswordResetFailedException.class);
        assertThat(otp.getAttempts()).isEqualTo(1);
        verify(refreshTokens, never()).logoutAll(any());
    }

    @Test
    void validCodeChangesPasswordAndInvalidatesTokens() {
        CredentialEntity credential = credential();
        UUID userId = credential.getUser().getId();
        PasswordResetOtpEntity otp = new PasswordResetOtpEntity();
        otp.setMobile("09123456789");
        otp.setCodeHash("stored-hash");
        otp.setExpiresAt(Instant.now().plusSeconds(60));
        when(credentials.findByIdentifierTypeAndIdentifier(IdentifierTypeEnum.EMAIL, "user@example.com")).thenReturn(Optional.of(credential));
        when(otps.findLocked(userId)).thenReturn(Optional.of(otp));
        when(applications.existsByUserIdAndMobileAndMobileVerifiedTrue(userId, "09123456789")).thenReturn(true);
        when(encoder.matches("123456", "stored-hash")).thenReturn(true);
        when(credentials.findByUser_Id(userId)).thenReturn(List.of(credential));
        when(encoder.encode("new-password")).thenReturn("new-hash");

        service.reset(new PasswordResetSmsConfirm("user@example.com", "09123456789", "123456", "new-password"));

        assertThat(credential.getPasswordHash()).isEqualTo("new-hash");
        verify(otps).delete(otp);
        verify(resetTokens).consumeActiveByUserId(eq(userId), any());
        verify(refreshTokens).logoutAll(userId);
    }

    private CredentialEntity credential() {
        UserEntity user = UserEntity.create(AccountStatusEnum.ACTIVE, Instant.now());
        ReflectionTestUtils.setField(user, "id", UUID.randomUUID());
        return CredentialEntity.create(user, "user@example.com", IdentifierTypeEnum.EMAIL, "hash", true, Instant.now());
    }
}
