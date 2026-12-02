package ir.atlasminds.monolith.modules.consulting.application.dto;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.OrganizationMember;
import ir.atlasminds.monolith.modules.consulting.domain.enums.MemberRole;

import java.time.Instant;
import java.util.UUID;

public record OrganizationMemberResponse(
        UUID id,
        UUID orgId,
        UUID authUserId,
        MemberRole role,
        boolean active,
        Instant joinedAt
) {
    public static OrganizationMemberResponse from(OrganizationMember m) {
        return new OrganizationMemberResponse(m.getId(), m.getOrgId(), m.getAuthUserId(), m.getRole(), m.isActive(), m.getJoinedAt());
    }
}
