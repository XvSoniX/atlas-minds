package ir.atlasminds.consulting.dto;

public record QueueItemResponse(
        String targetId,
        String targetVersion,
        String priority, // CRITICAL, DISAGREEMENT, REVIEWED, UNREVIEWED
        Double cvi,
        int totalReviews,
        int validReviews,
        int criticalCount,
        String decision,
        String notes,
        Integer minAge,
        Integer maxAge
) {
    public QueueItemResponse(
            String targetId,
            String targetVersion,
            String priority,
            Double cvi,
            int totalReviews,
            int validReviews,
            int criticalCount
    ) {
        this(targetId, targetVersion, priority, cvi, totalReviews, validReviews, criticalCount, null, null, null, null);
    }
}
