package ir.atlasminds.monolith.modules.consulting.application.dto;

import ir.atlasminds.monolith.modules.consulting.domain.enums.OrganizationStatus;
import ir.atlasminds.monolith.modules.consulting.domain.enums.OrganizationType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreateOrganizationRequest(
        @NotBlank(message = "Organization name is required")
        String name,

        @NotNull(message = "Organization type is required")
        OrganizationType type,

        OrganizationStatus status,
        int quotaLimit
) {
}
