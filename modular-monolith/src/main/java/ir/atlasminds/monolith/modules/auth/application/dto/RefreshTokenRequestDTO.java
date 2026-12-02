package ir.atlasminds.monolith.modules.auth.application.dto;

import jakarta.validation.constraints.NotBlank;

public record RefreshTokenRequestDTO(
        @NotBlank(message = "{refresh-token.required}")
        String refreshToken
) {

    @Override
    public String toString() {
        return "RefreshTokenRequestDTO";
    }
}
