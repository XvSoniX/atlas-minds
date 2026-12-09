package ir.atlasminds.monolith.modules.auth.application.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record PasswordResetSmsConfirm(
        @NotBlank @Size(max = 255) @Pattern(regexp = "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$") String email,
        @NotBlank @Pattern(regexp = "09[0-9]{9}") String mobile,
        @NotBlank @Pattern(regexp = "[0-9]{6}") String code,
        @NotBlank @Size(max = 128) String newPassword
) {
    @Override
    public String toString() { return "PasswordResetSmsConfirm[]"; }
}
