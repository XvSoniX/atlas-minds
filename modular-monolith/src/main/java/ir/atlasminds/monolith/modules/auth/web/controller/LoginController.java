package ir.atlasminds.monolith.modules.auth.web.controller;

import ir.atlasminds.monolith.modules.auth.application.dto.LoginRequestDTO;
import ir.atlasminds.monolith.modules.auth.application.dto.LoginResponseDTO;
import ir.atlasminds.monolith.modules.auth.application.service.LoginService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class LoginController {

    private final LoginService loginService;

    @PostMapping("/login")
    public LoginResponseDTO login(@Valid @RequestBody LoginRequestDTO request) {
        return loginService.login(request);
    }

    public record OtpLoginRequest(@NotBlank String mobile) {}
    public record OtpLoginVerify(@NotBlank String mobile, @NotBlank String code) {}

    @PostMapping("/login/otp/request")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void requestLoginOtp(@Valid @RequestBody OtpLoginRequest request) {
        loginService.requestLoginOtp(request.mobile());
    }

    @PostMapping("/login/otp/verify")
    public LoginResponseDTO loginWithOtp(@Valid @RequestBody OtpLoginVerify request) {
        return loginService.loginWithOtp(request.mobile(), request.code());
    }
}
