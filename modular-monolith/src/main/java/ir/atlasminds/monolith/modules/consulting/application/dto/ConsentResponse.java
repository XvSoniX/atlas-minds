package ir.atlasminds.monolith.modules.consulting.application.dto;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.ParentalConsent;

import java.time.Instant;
import java.util.UUID;

public record ConsentResponse(
        UUID id,
        UUID orgId,
        UUID examineeId,
        UUID parentAuthUserId,
        String consentVersion,
        boolean accepted,
        Instant revokedAt,
        String clientIp,
        Instant createdAt
) {
    public static ConsentResponse from(ParentalConsent c) {
        return new ConsentResponse(c.getId(), c.getOrgId(), c.getExamineeId(), c.getParentAuthUserId(), c.getConsentVersion(), c.isAccepted(), c.getRevokedAt(), c.getClientIp(), c.getCreatedAt());
    }
}
