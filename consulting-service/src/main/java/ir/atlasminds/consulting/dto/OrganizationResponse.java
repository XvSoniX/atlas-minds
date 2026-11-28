package ir.atlasminds.consulting.dto;

import ir.atlasminds.consulting.domain.entity.Organization;
import ir.atlasminds.consulting.domain.enums.OrganizationStatus;
import ir.atlasminds.consulting.domain.enums.OrganizationType;

import java.time.Instant;
import java.util.UUID;

public record OrganizationResponse(
        UUID id,
        String name,
        OrganizationType type,
        OrganizationStatus status,
        int quotaLimit,
        Instant createdAt
) {
    public static OrganizationResponse from(Organization o) {
        return new OrganizationResponse(o.getId(), o.getName(), o.getType(), o.getStatus(), o.getQuotaLimit(), o.getCreatedAt());
    }
}
