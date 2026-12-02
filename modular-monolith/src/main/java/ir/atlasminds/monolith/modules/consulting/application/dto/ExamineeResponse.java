package ir.atlasminds.monolith.modules.consulting.application.dto;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.ExamineeProfile;

import java.time.Instant;
import java.util.UUID;

public record ExamineeResponse(
        UUID id,
        UUID orgId,
        UUID pseudonymId,
        UUID parentAuthUserId,
        UUID studentAuthUserId,
        String birthYearMonth,
        String gradeLevel,
        Instant createdAt
) {
    public static ExamineeResponse from(ExamineeProfile p) {
        return new ExamineeResponse(
                p.getId(),
                p.getOrgId(),
                p.getPseudonymId(),
                p.getParentAuthUserId(),
                p.getStudentAuthUserId(),
                p.getBirthYearMonth(),
                p.getGradeLevel(),
                p.getCreatedAt()
        );
    }
}
