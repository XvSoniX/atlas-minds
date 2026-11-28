package ir.atlasminds.consulting.dto;

import ir.atlasminds.consulting.domain.entity.ReviewResolution;
import ir.atlasminds.consulting.domain.enums.ResolutionAction;

import java.time.Instant;
import java.util.UUID;

public record ResolutionResponse(
        UUID id,
        String targetId,
        String targetVersion,
        UUID analystUserId,
        ResolutionAction action,
        String reason,
        Instant createdAt
) {
    public static ResolutionResponse from(ReviewResolution r) {
        return new ResolutionResponse(r.getId(), r.getTargetId(), r.getTargetVersion(), r.getAnalystUserId(), r.getAction(), r.getReason(), r.getCreatedAt());
    }
}
