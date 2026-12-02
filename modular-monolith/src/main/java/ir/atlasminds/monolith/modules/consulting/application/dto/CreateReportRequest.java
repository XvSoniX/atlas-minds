package ir.atlasminds.monolith.modules.consulting.application.dto;

import ir.atlasminds.monolith.modules.consulting.domain.enums.ReportStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record CreateReportRequest(
        @NotNull(message = "Organization ID is required")
        UUID orgId,

        @NotNull(message = "Examinee ID is required")
        UUID examineeId,

        @NotNull(message = "Assessment session ID is required")
        UUID assessmentSessionId,

        @NotBlank(message = "Deterministic payload is required")
        String deterministicPayloadJson,

        ReportStatus status
) {
}
