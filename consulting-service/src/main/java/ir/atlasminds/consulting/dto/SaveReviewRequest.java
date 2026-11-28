package ir.atlasminds.consulting.dto;

import ir.atlasminds.consulting.domain.enums.ReviewStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record SaveReviewRequest(
        UUID orgId,

        @NotBlank(message = "Target version is required")
        String targetVersion,

        @NotNull(message = "Review status is required")
        ReviewStatus status,

        Integer expectedRevision,
        Integer relevance,
        Boolean outOfExpertise,
        Boolean keyIssue,
        Boolean deleteRecommended,
        String suggestedAction,
        String notes,
        String rawPayloadJson
) {
}
