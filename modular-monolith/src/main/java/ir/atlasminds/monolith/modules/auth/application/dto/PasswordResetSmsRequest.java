package ir.atlasminds.monolith.modules.auth.application.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record PasswordResetSmsRequest(
        @NotBlank @Size(max = 255) @Pattern(regexp = "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$") String email,
        @NotBlank @Pattern(regexp = "09[0-9]{9}") String mobile
) {
    @Override
    public String toString() { return "PasswordResetSmsRequest[]"; }
}
