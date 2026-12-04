package ir.atlasminds.monolith.modules.consulting.application.service;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.ItemReview;
import ir.atlasminds.monolith.modules.consulting.persistence.entity.ItemReviewHistory;
import ir.atlasminds.monolith.modules.consulting.persistence.entity.ReviewResolution;
import ir.atlasminds.monolith.modules.consulting.domain.enums.ReviewKind;
import ir.atlasminds.monolith.modules.consulting.domain.enums.ReviewStatus;
import ir.atlasminds.monolith.modules.consulting.domain.enums.ResolutionAction;
import ir.atlasminds.monolith.modules.consulting.application.dto.ItemReviewResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.QueueItemResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.ResolutionResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.SaveResolutionRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.SaveReviewRequest;
import ir.atlasminds.monolith.modules.consulting.application.exception.ResourceNotFoundException;
import ir.atlasminds.monolith.modules.consulting.application.exception.BusinessRuleException;
import ir.atlasminds.monolith.modules.consulting.application.exception.RevisionConflictException;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.ItemReviewHistoryRepository;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.ItemReviewRepository;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.ReviewResolutionRepository;
import ir.atlasminds.monolith.modules.consulting.application.security.TenantAccessGuard;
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

    @Transactional("consultingTransactionManager")
    public ItemReviewResponse saveReview(ReviewKind kind, String targetId, SaveReviewRequest request) {
        tenantAccessGuard.requireActiveMember(request.orgId());
        ResolutionAction decision = null;
        String note = request.notes() == null ? "" : request.notes().trim();
        if (kind == ReviewKind.ITEM) {
            decision = switch (String.valueOf(request.suggestedAction())) {
                case "KEEP" -> ResolutionAction.ACCEPTED;
                case "NEEDS_REVISION" -> ResolutionAction.NEEDS_REVISION;
                case "DROP" -> ResolutionAction.REJECTED;
                default -> throw new BusinessRuleException("Choose a valid question decision");
            };
            if (request.status() == ReviewStatus.SUBMITTED && decision == ResolutionAction.NEEDS_REVISION && note.isBlank())
                throw new BusinessRuleException("A revision comment is required");
        }
        UUID currentUserId = tenantAccessGuard.getCurrentUserId();
        String payloadJson = buildPayloadJson(request);

        Optional<ItemReview> existingOpt = reviewRepository.findByOrgIdAndReviewerUserIdAndKindAndTargetIdAndTargetVersion(
                request.orgId(), currentUserId, kind, targetId, request.targetVersion()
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

        if (decision != null && request.status() == ReviewStatus.SUBMITTED) {
            ReviewResolution resolution = resolutionRepository.findByTargetIdAndTargetVersion(targetId, request.targetVersion())
                    .orElse(new ReviewResolution(targetId, request.targetVersion(), currentUserId, decision,
                            decision == ResolutionAction.NEEDS_REVISION ? note : decision.name()));
            resolution.setAction(decision);
            resolution.setReason(decision == ResolutionAction.NEEDS_REVISION ? note : decision.name());
            resolution.setAnalystUserId(currentUserId);
            resolution.setSyncPending(true);
            resolution.setSyncNextAttemptAt(java.time.Instant.now());
            resolution.setSyncLastError(null);
            resolutionRepository.saveAndFlush(resolution);
        }

        return ItemReviewResponse.from(saved);
    }

    @Transactional(transactionManager = "consultingTransactionManager", readOnly = true)
    public ItemReviewResponse getReview(ReviewKind kind, String targetId, String targetVersion) {
        UUID currentUserId = tenantAccessGuard.getCurrentUserId();
        ItemReview review = reviewRepository.findByReviewerUserIdAndKindAndTargetIdAndTargetVersion(
                currentUserId, kind, targetId, targetVersion
        ).orElseThrow(() -> new ResourceNotFoundException("Review not found for target " + targetId));
        return ItemReviewResponse.from(review);
    }

    @Transactional(transactionManager = "consultingTransactionManager", readOnly = true)
    public List<QueueItemResponse> getReviewQueue() {
        return summarizeQueue(reviewRepository.findAll());
    }

    @Transactional(transactionManager = "consultingTransactionManager", readOnly = true)
    public List<QueueItemResponse> getReviewQueue(UUID orgId) {
        tenantAccessGuard.requireActiveMember(orgId);
        return summarizeQueue(reviewRepository.findByOrgIdAndKind(orgId, ReviewKind.ITEM));
    }

    private List<QueueItemResponse> summarizeQueue(List<ItemReview> allReviews) {
        Map<String, List<ItemReview>> grouped = new HashMap<>();

        for (ItemReview r : allReviews) {
            if (r.getStatus() != ReviewStatus.SUBMITTED) continue;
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

    @Transactional("consultingTransactionManager")
    public ResolutionResponse saveResolution(SaveResolutionRequest request) {
        UUID analystUserId = tenantAccessGuard.getCurrentUserId();

        ReviewResolution resolution = resolutionRepository.findByTargetIdAndTargetVersion(request.targetId(), request.targetVersion())
                .orElse(new ReviewResolution(request.targetId(), request.targetVersion(), analystUserId, request.action(), request.reason()));

        resolution.setAction(request.action());
        resolution.setReason(request.reason());
        resolution.setAnalystUserId(analystUserId);

        boolean questionReview = reviewRepository.findByTargetIdAndTargetVersion(request.targetId(), request.targetVersion())
                .stream().anyMatch(review -> review.getKind() == ReviewKind.ITEM);
        resolution.setSyncPending(questionReview);
        resolution.setSyncNextAttemptAt(questionReview ? java.time.Instant.now() : null);
        resolution.setSyncLastError(null);

        ReviewResolution saved = resolutionRepository.saveAndFlush(resolution);
        return ResolutionResponse.from(saved);
    }

    public record SyncStatus(String targetId, String targetVersion, boolean pending, java.time.Instant nextAttemptAt, String lastError) {}

    @Transactional(transactionManager = "consultingTransactionManager", readOnly = true)
    public List<SyncStatus> getSyncStatus(String targetId) {
        return resolutionRepository.findByTargetId(targetId).stream()
                .map(resolution -> new SyncStatus(resolution.getTargetId(), resolution.getTargetVersion(),
                        resolution.isSyncPending(), resolution.getSyncNextAttemptAt(), resolution.getSyncLastError()))
                .toList();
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
