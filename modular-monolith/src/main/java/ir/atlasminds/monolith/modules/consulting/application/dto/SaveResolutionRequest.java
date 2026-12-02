package ir.atlasminds.monolith.modules.consulting.application.dto;

import ir.atlasminds.monolith.modules.consulting.domain.enums.ResolutionAction;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record SaveResolutionRequest(
        @NotBlank(message = "Target ID is required")
        String targetId,

        @NotBlank(message = "Target version is required")
        String targetVersion,

        @NotNull(message = "Resolution action is required")
        ResolutionAction action,

        @NotBlank(message = "Reason is required")
        String reason
) {
}
