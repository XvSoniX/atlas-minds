package ir.atlasminds.monolith.modules.auth.web.controller;

import ir.atlasminds.monolith.modules.auth.application.dto.ChangePasswordRequestDTO;
import ir.atlasminds.monolith.modules.auth.application.dto.ForgotPasswordRequestDTO;
import ir.atlasminds.monolith.modules.auth.application.dto.ResetPasswordRequestDTO;
import ir.atlasminds.monolith.modules.auth.application.dto.PasswordResetSmsRequest;
import ir.atlasminds.monolith.modules.auth.application.dto.PasswordResetSmsConfirm;
import ir.atlasminds.monolith.modules.auth.application.service.PasswordResetSmsService;
import ir.atlasminds.monolith.modules.auth.application.exception.AuthenticationFailedException;
import ir.atlasminds.monolith.modules.auth.application.service.PasswordService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/auth/password")
@RequiredArgsConstructor
public class PasswordController {

    private final PasswordService passwordService;
    private final PasswordResetSmsService passwordResetSmsService;

    @PostMapping("/change")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ChangePasswordRequestDTO request
    ) {
        passwordService.changePassword(subject(jwt), request);
    }

    @PostMapping("/forgot")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void forgotPassword(@Valid @RequestBody ForgotPasswordRequestDTO request) {
        passwordService.requestReset(request);
    }

    @PostMapping("/reset")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resetPassword(@Valid @RequestBody ResetPasswordRequestDTO request) {
        passwordService.resetPassword(request);
    }

    public record OtpResetRequest(@NotBlank String mobile) {}
    public record OtpResetConfirm(@NotBlank String mobile, @NotBlank String code, @NotBlank @Size(max = 128) String newPassword) {}

    @PostMapping("/otp/request")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void requestOtpReset(@Valid @RequestBody OtpResetRequest request) {
        passwordResetSmsService.request(new PasswordResetSmsRequest(null, request.mobile()));
    }

    @PostMapping("/otp/reset")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void confirmOtpReset(@Valid @RequestBody OtpResetConfirm request) {
        passwordResetSmsService.reset(new PasswordResetSmsConfirm(null, request.mobile(), request.code(), request.newPassword()));
    }

    @PostMapping("/forgot/sms")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void forgotPasswordSms(@Valid @RequestBody PasswordResetSmsRequest request) {
        passwordResetSmsService.request(request);
    }

    @PostMapping("/reset/sms")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resetPasswordSms(@Valid @RequestBody PasswordResetSmsConfirm request) {
        passwordResetSmsService.reset(request);
    }

    private UUID subject(Jwt jwt) {
        if (jwt == null || jwt.getSubject() == null) {
            throw new AuthenticationFailedException();
        }
        try {
            return UUID.fromString(jwt.getSubject());
        } catch (IllegalArgumentException exception) {
            throw new AuthenticationFailedException();
        }
    }
}
