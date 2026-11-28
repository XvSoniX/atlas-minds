package ir.atlasminds.consulting.dto;

import ir.atlasminds.consulting.domain.entity.ClinicalReport;

import java.time.Instant;
import java.util.UUID;

public record ParentReportResponse(
        UUID id,
        UUID examineeId,
        UUID assessmentSessionId,
        String narrative,
        String clinicianNotes,
        Instant signedAt,
        String status
) {
    public static ParentReportResponse from(ClinicalReport r) {
        String narrative = r.getEditedNarrative() != null && !r.getEditedNarrative().isBlank()
                ? r.getEditedNarrative()
                : "Assessment report signed and verified by clinical team.";
        return new ParentReportResponse(
                r.getId(),
                r.getExamineeId(),
                r.getAssessmentSessionId(),
                narrative,
                r.getClinicianNotes(),
                r.getSignedAt(),
                r.getStatus().name()
        );
    }
}
