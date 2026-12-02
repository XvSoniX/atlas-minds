package ir.atlasminds.monolith.modules.consulting.application.dto;

import ir.atlasminds.monolith.modules.consulting.domain.enums.MemberRole;
import jakarta.validation.constraints.NotNull;

public record CreateInviteRequest(
        @NotNull(message = "Target role is required")
        MemberRole targetRole,
        String title,
        Integer validityDays
) {
}
