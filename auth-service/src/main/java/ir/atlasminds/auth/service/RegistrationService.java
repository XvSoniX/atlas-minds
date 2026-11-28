package ir.atlasminds.auth.service;

import ir.atlasminds.auth.dto.RegistrationRequestDTO;
import ir.atlasminds.auth.dto.RegistrationResponseDTO;

public interface RegistrationService {

    /**
     * Creates a pending user, stores the Argon2 password hash, and assigns {@code ROLE_USER}.
     */
    RegistrationResponseDTO register(RegistrationRequestDTO request);
}
