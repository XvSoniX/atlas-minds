package ir.atlasminds.consulting.dto;

import ir.atlasminds.consulting.domain.entity.SessionQualityRecord;
import ir.atlasminds.consulting.domain.enums.QualityDisposition;

import java.time.Instant;
import java.util.UUID;

public record SessionQualityResponse(
        UUID id,
        UUID assessmentSessionId,
        UUID examineeId,
        QualityDisposition disposition,
        UUID recordedByUserId,
        Instant createdAt
) {
    public static SessionQualityResponse from(SessionQualityRecord q) {
        return new SessionQualityResponse(q.getId(), q.getAssessmentSessionId(), q.getExamineeId(), q.getDisposition(), q.getRecordedByUserId(), q.getCreatedAt());
    }
}
