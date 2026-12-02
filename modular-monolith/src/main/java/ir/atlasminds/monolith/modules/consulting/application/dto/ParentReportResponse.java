package ir.atlasminds.monolith.modules.consulting.application.dto;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.ClinicalReport;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.UUID;

public record ParentReportResponse(
        UUID id,
        UUID examineeId,
        UUID assessmentSessionId,
        String narrative,
        String clinicianNotes,
        Instant signedAt,
        String status,
        String qualityStatus
) {
    private static final JsonMapper MAPPER = JsonMapper.builder().build();

    public static ParentReportResponse from(ClinicalReport report) {
        String narrative = report.getEditedNarrative();
        String qualityStatus = null;
        try {
            JsonNode node = MAPPER.readTree(report.getDeterministicPayloadJson());
            if (node != null && node.isObject()) {
                if (node.path("general_summary").isString()) {
                    narrative = node.path("general_summary").asString();
                }
                if (node.path("quality_status").isString()) {
                    qualityStatus = node.path("quality_status").asString();
                }
            }
        } catch (RuntimeException ignored) {
            qualityStatus = null;
        }
        if (narrative == null || narrative.isBlank()) {
            narrative = "کارنامهٔ قاعده‌محور پس از امضای مشاور در دسترس است.";
        }
        return new ParentReportResponse(
                report.getId(),
                report.getExamineeId(),
                report.getAssessmentSessionId(),
                narrative,
                report.getClinicianNotes(),
                report.getSignedAt(),
                report.getStatus().name(),
                qualityStatus
        );
    }
}
