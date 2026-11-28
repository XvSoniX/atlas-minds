package ir.atlasminds.consulting.dto;

import ir.atlasminds.consulting.domain.entity.FamilyContext;

import java.time.Instant;
import java.util.UUID;

public record FamilyContextResponse(
        UUID id,
        UUID examineeId,
        UUID assessmentSessionId,
        String formVersion,
        int versionNo,
        String answersJson,
        Instant createdAt
) {
    public static FamilyContextResponse from(FamilyContext f) {
        return new FamilyContextResponse(f.getId(), f.getExamineeId(), f.getAssessmentSessionId(), f.getFormVersion(), f.getVersionNo(), f.getAnswersJson(), f.getCreatedAt());
    }
}
