package ir.atlasminds.consulting.service;

import ir.atlasminds.consulting.domain.entity.ItemReview;
import ir.atlasminds.consulting.domain.entity.ItemReviewHistory;
import ir.atlasminds.consulting.domain.entity.ReviewResolution;
import ir.atlasminds.consulting.domain.enums.ReviewKind;
import ir.atlasminds.consulting.domain.enums.ReviewStatus;
import ir.atlasminds.consulting.dto.ItemReviewResponse;
import ir.atlasminds.consulting.dto.QueueItemResponse;
import ir.atlasminds.consulting.dto.ResolutionResponse;
import ir.atlasminds.consulting.dto.SaveResolutionRequest;
import ir.atlasminds.consulting.dto.SaveReviewRequest;
import ir.atlasminds.consulting.exception.ResourceNotFoundException;
import ir.atlasminds.consulting.exception.RevisionConflictException;
import ir.atlasminds.consulting.repository.ItemReviewHistoryRepository;
import ir.atlasminds.consulting.repository.ItemReviewRepository;
import ir.atlasminds.consulting.repository.ReviewResolutionRepository;
import ir.atlasminds.consulting.security.TenantAccessGuard;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ItemReviewService {

    private final ItemReviewRepository reviewRepository;
    private final ItemReviewHistoryRepository historyRepository;
    private final ReviewResolutionRepository resolutionRepository;
    private final TenantAccessGuard tenantAccessGuard;
    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    @Transactional
    public ItemReviewResponse saveReview(ReviewKind kind, String targetId, SaveReviewRequest request) {
        UUID currentUserId = tenantAccessGuard.getCurrentUserId();
        String payloadJson = buildPayloadJson(request);

        Optional<ItemReview> existingOpt = reviewRepository.findByReviewerUserIdAndKindAndTargetIdAndTargetVersion(
                currentUserId, kind, targetId, request.targetVersion()
        );

        ItemReview review;
        if (existingOpt.isPresent()) {
            review = existingOpt.get();
            if (request.expectedRevision() != null && request.expectedRevision() != review.getRevision()) {
                throw new RevisionConflictException(
                        "Revision conflict. Expected: " + request.expectedRevision() + ", but was: " + review.getRevision()
                );
            }

            ReviewStatus newStatus = request.status();
            if (review.getStatus() == ReviewStatus.SUBMITTED && request.status() == null) {
                newStatus = ReviewStatus.DRAFT;
            }

            review.setStatus(newStatus);
            review.setPayloadJson(payloadJson);
            review.setRevision(review.getRevision() + 1);
            if (request.orgId() != null) {
                review.setOrgId(request.orgId());
            }
        } else {
            review = new ItemReview(
                    request.orgId(),
                    currentUserId,
                    kind,
                    targetId,
                    request.targetVersion(),
                    request.status(),
                    payloadJson,
                    1
            );
        }

        ItemReview saved = reviewRepository.saveAndFlush(review);

        ItemReviewHistory history = new ItemReviewHistory(
                saved.getId(),
                saved.getRevision(),
                saved.getStatus(),
                saved.getPayloadJson()
        );
        historyRepository.saveAndFlush(history);

        return ItemReviewResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public ItemReviewResponse getReview(ReviewKind kind, String targetId, String targetVersion) {
        UUID currentUserId = tenantAccessGuard.getCurrentUserId();
        ItemReview review = reviewRepository.findByReviewerUserIdAndKindAndTargetIdAndTargetVersion(
                currentUserId, kind, targetId, targetVersion
        ).orElseThrow(() -> new ResourceNotFoundException("Review not found for target " + targetId));
        return ItemReviewResponse.from(review);
    }

    @Transactional(readOnly = true)
    public List<QueueItemResponse> getReviewQueue() {
        List<ItemReview> allReviews = reviewRepository.findAll();
        Map<String, List<ItemReview>> grouped = new HashMap<>();

        for (ItemReview r : allReviews) {
            String key = r.getTargetId() + "::" + r.getTargetVersion();
            grouped.computeIfAbsent(key, k -> new ArrayList<>()).add(r);
        }

        List<QueueItemResponse> queue = new ArrayList<>();
        for (Map.Entry<String, List<ItemReview>> entry : grouped.entrySet()) {
            String[] parts = entry.getKey().split("::", 2);
            String targetId = parts[0];
            String targetVersion = parts.length > 1 ? parts[1] : "1.0";
            List<ItemReview> reviews = entry.getValue();

            int total = reviews.size();
            int valid = 0;
            int highRelevance = 0;
            int criticalCount = 0;
            List<Integer> ratings = new ArrayList<>();

            for (ItemReview r : reviews) {
                try {
                    JsonNode node = jsonMapper.readTree(r.getPayloadJson());
                    boolean outOfExpertise = node.path("outOfExpertise").asBoolean(false);
                    boolean keyIssue = node.path("keyIssue").asBoolean(false);
                    boolean deleteRec = node.path("deleteRecommended").asBoolean(false);
                    int relevance = node.path("relevance").asInt(0);

                    if (keyIssue || deleteRec) {
                        criticalCount++;
                    }

                    if (!outOfExpertise && relevance > 0) {
                        valid++;
                        ratings.add(relevance);
                        if (relevance >= 3) {
                            highRelevance++;
                        }
                    }
                } catch (Exception ignored) {
                }
            }

            Double cvi = valid > 0 ? (double) highRelevance / valid : null;

            String priority;
            if (criticalCount > 0) {
                priority = "CRITICAL";
            } else if (valid > 1 && hasDisagreement(ratings)) {
                priority = "DISAGREEMENT";
            } else if (total > 0) {
                priority = "REVIEWED";
            } else {
                priority = "UNREVIEWED";
            }

            queue.add(new QueueItemResponse(targetId, targetVersion, priority, cvi, total, valid, criticalCount));
        }

        // Sort by priority order: CRITICAL -> DISAGREEMENT -> REVIEWED -> UNREVIEWED
        Map<String, Integer> priorityOrder = Map.of(
                "CRITICAL", 1,
                "DISAGREEMENT", 2,
                "REVIEWED", 3,
                "UNREVIEWED", 4
        );
        queue.sort(Comparator.comparingInt(q -> priorityOrder.getOrDefault(q.priority(), 5)));
        return queue;
    }

    @Transactional
    public ResolutionResponse saveResolution(SaveResolutionRequest request) {
        UUID analystUserId = tenantAccessGuard.getCurrentUserId();

        ReviewResolution resolution = resolutionRepository.findByTargetIdAndTargetVersion(request.targetId(), request.targetVersion())
                .orElse(new ReviewResolution(request.targetId(), request.targetVersion(), analystUserId, request.action(), request.reason()));

        resolution.setAction(request.action());
        resolution.setReason(request.reason());
        resolution.setAnalystUserId(analystUserId);

        ReviewResolution saved = resolutionRepository.saveAndFlush(resolution);
        return ResolutionResponse.from(saved);
    }

    private boolean hasDisagreement(List<Integer> ratings) {
        if (ratings.size() < 2) return false;
        int min = ratings.stream().min(Integer::compare).orElse(0);
        int max = ratings.stream().max(Integer::compare).orElse(0);
        return (max - min) >= 2;
    }

    private String buildPayloadJson(SaveReviewRequest request) {
        if (request.rawPayloadJson() != null && !request.rawPayloadJson().isBlank()) {
            return request.rawPayloadJson();
        }
        Map<String, Object> map = new LinkedHashMap<>();
        if (request.relevance() != null) map.put("relevance", request.relevance());
        if (request.outOfExpertise() != null) map.put("outOfExpertise", request.outOfExpertise());
        if (request.keyIssue() != null) map.put("keyIssue", request.keyIssue());
        if (request.deleteRecommended() != null) map.put("deleteRecommended", request.deleteRecommended());
        if (request.suggestedAction() != null) map.put("suggestedAction", request.suggestedAction());
        if (request.notes() != null) map.put("notes", request.notes());
        try {
            return jsonMapper.writeValueAsString(map);
        } catch (Exception e) {
            return "{}";
        }
    }
}
