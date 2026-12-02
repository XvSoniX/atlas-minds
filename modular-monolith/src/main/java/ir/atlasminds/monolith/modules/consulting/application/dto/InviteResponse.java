package ir.atlasminds.monolith.modules.consulting.application.dto;

import ir.atlasminds.monolith.modules.consulting.domain.enums.MemberRole;

import java.time.Instant;
import java.util.UUID;

public record InviteResponse(
        UUID id,
        UUID orgId,
        MemberRole targetRole,
        String title,
        Instant expiresAt,
        String inviteToken,
        Instant createdAt
) {
}
