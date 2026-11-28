package ir.atlasminds.consulting.dto;

import ir.atlasminds.consulting.domain.enums.MemberRole;
import jakarta.validation.constraints.NotNull;

public record CreateInviteRequest(
        @NotNull(message = "Target role is required")
        MemberRole targetRole,
        String title,
        Integer validityDays
) {
}
