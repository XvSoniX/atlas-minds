package ir.atlasminds.consulting.dto;

import ir.atlasminds.consulting.domain.enums.ReviewDecision;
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
        String rawPayloadJson,
        ReviewDecision decision,
        Integer minAge,
        Integer maxAge
) {
    public SaveReviewRequest(
            UUID orgId,
            String targetVersion,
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
        this(orgId, targetVersion, status, expectedRevision, relevance, outOfExpertise,
                keyIssue, deleteRecommended, suggestedAction, notes, rawPayloadJson, null, null, null);
    }
}
