package ir.atlasminds.monolith.modules.auth.application.service;

import ir.atlasminds.monolith.modules.auth.application.dto.RegistrationRequestDTO;
import ir.atlasminds.monolith.modules.auth.application.dto.RegistrationResponseDTO;

public interface RegistrationService {

    /**
     * Creates a pending user, stores the Argon2 password hash, and assigns {@code ROLE_USER}.
     */
    RegistrationResponseDTO register(RegistrationRequestDTO request);

    void sendRegistrationOtp(String mobile);

    void verifyRegistrationOtp(String mobile, String code);
}
