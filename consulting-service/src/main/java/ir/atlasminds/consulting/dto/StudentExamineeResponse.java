package ir.atlasminds.consulting.dto;

import ir.atlasminds.consulting.domain.entity.ExamineeProfile;

import java.util.UUID;

public record StudentExamineeResponse(
        UUID id,
        UUID orgId,
        UUID pseudonymId,
        String birthYearMonth,
        String gradeLevel,
        boolean activeConsent
) {
    public static StudentExamineeResponse from(ExamineeProfile profile, boolean activeConsent) {
        return new StudentExamineeResponse(
                profile.getId(),
                profile.getOrgId(),
                profile.getPseudonymId(),
                profile.getBirthYearMonth(),
                profile.getGradeLevel(),
                activeConsent
        );
    }
}
