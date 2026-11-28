package ir.atlasminds.consulting.dto;

import ir.atlasminds.consulting.domain.entity.ClinicalReport;
import ir.atlasminds.consulting.domain.enums.ReportStatus;

import java.time.Instant;
import java.util.UUID;

public record ClinicalReportResponse(
        UUID id,
        UUID orgId,
        UUID examineeId,
        UUID assessmentSessionId,
        String deterministicPayloadJson,
        String clinicianNotes,
        String editedNarrative,
        ReportStatus status,
        UUID signedByUserId,
        Instant signedAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static ClinicalReportResponse from(ClinicalReport r) {
        return new ClinicalReportResponse(r.getId(), r.getOrgId(), r.getExamineeId(), r.getAssessmentSessionId(), r.getDeterministicPayloadJson(), r.getClinicianNotes(), r.getEditedNarrative(), r.getStatus(), r.getSignedByUserId(), r.getSignedAt(), r.getCreatedAt(), r.getUpdatedAt());
    }
}
