package ir.atlasminds.monolith.modules.consulting.application.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.util.UUID;

public record CreateExamineeRequest(
        @NotNull(message = "Parent auth user id is required")
        UUID parentAuthUserId,

        @NotBlank(message = "Birth year-month is required")
        @Pattern(regexp = "^\\d{4}-(0[1-9]|1[0-2])$", message = "Birth year-month must be in YYYY-MM format")
        String birthYearMonth,

        @NotBlank(message = "Grade level is required")
        String gradeLevel,

        UUID studentAuthUserId
) {
}
