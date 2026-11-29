package ir.atlasminds.consulting.dto;

import ir.atlasminds.consulting.domain.entity.ClinicalReport;

import java.time.Instant;
import java.util.UUID;

public record ParentReportSummaryResponse(
        UUID id,
        UUID examineeId,
        String status,
        Instant signedAt
) {
    public static ParentReportSummaryResponse from(ClinicalReport report) {
        return new ParentReportSummaryResponse(
                report.getId(),
                report.getExamineeId(),
                report.getStatus().name(),
                report.getSignedAt()
        );
    }
}
