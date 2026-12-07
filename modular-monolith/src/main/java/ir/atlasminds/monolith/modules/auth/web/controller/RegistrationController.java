package ir.atlasminds.monolith.modules.auth.web.controller;

import ir.atlasminds.monolith.modules.auth.application.dto.RegistrationRequestDTO;
import ir.atlasminds.monolith.modules.auth.application.dto.RegistrationResponseDTO;
import ir.atlasminds.monolith.modules.auth.application.service.RegistrationService;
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
public class RegistrationController {

    private final RegistrationService registrationService;

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public RegistrationResponseDTO register(@Valid @RequestBody RegistrationRequestDTO request) {
        return registrationService.register(request);
    }

    public record OtpRequest(@NotBlank String mobile) {}
    public record OtpVerify(@NotBlank String mobile, @NotBlank String code) {}

    @PostMapping("/register/otp/request")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void requestRegisterOtp(@Valid @RequestBody OtpRequest request) {
        registrationService.sendRegistrationOtp(request.mobile());
    }

    @PostMapping("/register/otp/verify")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void verifyRegisterOtp(@Valid @RequestBody OtpVerify request) {
        registrationService.verifyRegistrationOtp(request.mobile(), request.code());
    }
}
