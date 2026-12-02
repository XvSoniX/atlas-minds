package ir.atlasminds.monolith.modules.consulting.application.dto;

public record QueueItemResponse(
        String targetId,
        String targetVersion,
        String priority, // CRITICAL, DISAGREEMENT, REVIEWED, UNREVIEWED
        Double cvi,
        int totalReviews,
        int validReviews,
        int criticalCount
) {
}
