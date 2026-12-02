package ir.atlasminds.monolith.modules.consulting.application.dto;

import ir.atlasminds.monolith.modules.consulting.domain.enums.QualityDisposition;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record SessionQualityRequest(
        @NotNull(message = "Examinee id is required")
        UUID examineeId,

        String selfReportJson,
        String observerEventsJson,

        @NotNull(message = "Disposition is required")
        QualityDisposition disposition,

        String reasonCodesJson
) {
}
