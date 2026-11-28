package ir.atlasminds.auth.dto;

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
