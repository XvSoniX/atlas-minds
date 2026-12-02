package ir.atlasminds.monolith.modules.consulting.application.dto;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.ItemReview;
import ir.atlasminds.monolith.modules.consulting.domain.enums.ReviewKind;
import ir.atlasminds.monolith.modules.consulting.domain.enums.ReviewStatus;

import java.time.Instant;
import java.util.UUID;

public record ItemReviewResponse(
        UUID id,
        UUID orgId,
        UUID reviewerUserId,
        ReviewKind kind,
        String targetId,
        String targetVersion,
        ReviewStatus status,
        String payloadJson,
        int revision,
        Instant updatedAt
) {
    public static ItemReviewResponse from(ItemReview r) {
        return new ItemReviewResponse(r.getId(), r.getOrgId(), r.getReviewerUserId(), r.getKind(), r.getTargetId(), r.getTargetVersion(), r.getStatus(), r.getPayloadJson(), r.getRevision(), r.getUpdatedAt());
    }
}
