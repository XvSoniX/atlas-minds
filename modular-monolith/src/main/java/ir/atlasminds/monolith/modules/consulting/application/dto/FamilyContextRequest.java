package ir.atlasminds.monolith.modules.consulting.application.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record FamilyContextRequest(
        @NotNull(message = "Examinee id is required")
        UUID examineeId,

        @NotBlank(message = "Form version is required")
        String formVersion,

        Integer versionNo,

        @NotBlank(message = "Answers JSON is required")
        String answersJson
) {
}
