package ir.atlasminds.consulting.service;

import ir.atlasminds.consulting.domain.entity.ItemReview;
import ir.atlasminds.consulting.domain.entity.ItemReviewHistory;
import ir.atlasminds.consulting.domain.entity.ReviewResolution;
import ir.atlasminds.consulting.domain.enums.ResolutionAction;
import ir.atlasminds.consulting.domain.enums.ReviewKind;
import ir.atlasminds.consulting.domain.enums.ReviewStatus;
import ir.atlasminds.consulting.dto.ItemReviewResponse;
import ir.atlasminds.consulting.dto.QueueItemResponse;
import ir.atlasminds.consulting.dto.ResolutionResponse;
import ir.atlasminds.consulting.dto.SaveResolutionRequest;
import ir.atlasminds.consulting.dto.SaveReviewRequest;
import ir.atlasminds.consulting.exception.RevisionConflictException;
import ir.atlasminds.consulting.repository.ItemReviewHistoryRepository;
import ir.atlasminds.consulting.repository.ItemReviewRepository;
import ir.atlasminds.consulting.repository.ReviewResolutionRepository;
import ir.atlasminds.consulting.security.TenantAccessGuard;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ItemReviewServiceTest {

    @Mock
    private ItemReviewRepository reviewRepository;
    @Mock
    private ItemReviewHistoryRepository historyRepository;
    @Mock
    private ReviewResolutionRepository resolutionRepository;
    @Mock
    private TenantAccessGuard tenantAccessGuard;

    private ItemReviewService itemReviewService;

    @BeforeEach
    void setUp() {
        itemReviewService = new ItemReviewService(
                reviewRepository, historyRepository, resolutionRepository, tenantAccessGuard
        );
    }

    @Test
    void saveReviewCreatesNewReviewAndSavesHistorySnapshot() {
        UUID reviewerId = UUID.randomUUID();
        when(tenantAccessGuard.getCurrentUserId()).thenReturn(reviewerId);
        when(reviewRepository.findByReviewerUserIdAndKindAndTargetIdAndTargetVersion(reviewerId, ReviewKind.ITEM, "ITEM-001", "1.0"))
                .thenReturn(Optional.empty());

        when(reviewRepository.saveAndFlush(any(ItemReview.class))).thenAnswer(inv -> {
            ItemReview r = inv.getArgument(0);
            r.setId(UUID.randomUUID());
            return r;
        });

        SaveReviewRequest request = new SaveReviewRequest(
                UUID.randomUUID(), "1.0", ReviewStatus.SUBMITTED, null, 4, false, false, false, "ACCEPT", "Good item", null
        );

        ItemReviewResponse response = itemReviewService.saveReview(ReviewKind.ITEM, "ITEM-001", request);

        assertThat(response.targetId()).isEqualTo("ITEM-001");
        assertThat(response.revision()).isEqualTo(1);
        verify(historyRepository).saveAndFlush(any(ItemReviewHistory.class));
    }

    @Test
    void saveReviewDetectsRevisionConflictAndThrows409() {
        UUID reviewerId = UUID.randomUUID();
        ItemReview existing = new ItemReview(UUID.randomUUID(), reviewerId, ReviewKind.ITEM, "ITEM-001", "1.0", ReviewStatus.DRAFT, "{}", 2);
        existing.setId(UUID.randomUUID());

        when(tenantAccessGuard.getCurrentUserId()).thenReturn(reviewerId);
        when(reviewRepository.findByReviewerUserIdAndKindAndTargetIdAndTargetVersion(reviewerId, ReviewKind.ITEM, "ITEM-001", "1.0"))
                .thenReturn(Optional.of(existing));

        // Client expected revision 1, but database is at revision 2
        SaveReviewRequest request = new SaveReviewRequest(
                existing.getOrgId(), "1.0", ReviewStatus.SUBMITTED, 1, 4, false, false, false, null, null, null
        );

        assertThatThrownBy(() -> itemReviewService.saveReview(ReviewKind.ITEM, "ITEM-001", request))
                .isInstanceOf(RevisionConflictException.class)
                .hasMessageContaining("Revision conflict");
    }

    @Test
    void getReviewQueueCalculatesCviAndSortsByPriority() {
        UUID rev1 = UUID.randomUUID();
        UUID rev2 = UUID.randomUUID();
        UUID rev3 = UUID.randomUUID();

        // Target A: critical issue (keyIssue = true) -> CRITICAL priority
        ItemReview r1 = new ItemReview(UUID.randomUUID(), rev1, ReviewKind.ITEM, "ITEM-A", "1.0", ReviewStatus.SUBMITTED,
                "{\"relevance\": 2, \"keyIssue\": true, \"outOfExpertise\": false}", 1);

        // Target B: ratings 4 and 1 (diff >= 2) -> DISAGREEMENT priority
        ItemReview r2 = new ItemReview(UUID.randomUUID(), rev2, ReviewKind.ITEM, "ITEM-B", "1.0", ReviewStatus.SUBMITTED,
                "{\"relevance\": 4, \"keyIssue\": false, \"outOfExpertise\": false}", 1);
        ItemReview r3 = new ItemReview(UUID.randomUUID(), rev3, ReviewKind.ITEM, "ITEM-B", "1.0", ReviewStatus.SUBMITTED,
                "{\"relevance\": 1, \"keyIssue\": false, \"outOfExpertise\": false}", 1);

        // Target C: ratings 3 and 4, one outOfExpertise -> CVI = 2/2 = 1.0 -> REVIEWED priority
        ItemReview r4 = new ItemReview(UUID.randomUUID(), rev1, ReviewKind.ITEM, "ITEM-C", "1.0", ReviewStatus.SUBMITTED,
                "{\"relevance\": 3, \"keyIssue\": false, \"outOfExpertise\": false}", 1);
        ItemReview r5 = new ItemReview(UUID.randomUUID(), rev2, ReviewKind.ITEM, "ITEM-C", "1.0", ReviewStatus.SUBMITTED,
                "{\"relevance\": 4, \"keyIssue\": false, \"outOfExpertise\": false}", 1);
        ItemReview r6 = new ItemReview(UUID.randomUUID(), rev3, ReviewKind.ITEM, "ITEM-C", "1.0", ReviewStatus.SUBMITTED,
                "{\"relevance\": 1, \"keyIssue\": false, \"outOfExpertise\": true}", 1); // Ignored in CVI

        when(reviewRepository.findAll()).thenReturn(List.of(r1, r2, r3, r4, r5, r6));

        List<QueueItemResponse> queue = itemReviewService.getReviewQueue();

        assertThat(queue).hasSize(3);
        // Ordering must be CRITICAL -> DISAGREEMENT -> REVIEWED
        assertThat(queue.get(0).targetId()).isEqualTo("ITEM-A");
        assertThat(queue.get(0).priority()).isEqualTo("CRITICAL");

        assertThat(queue.get(1).targetId()).isEqualTo("ITEM-B");
        assertThat(queue.get(1).priority()).isEqualTo("DISAGREEMENT");

        assertThat(queue.get(2).targetId()).isEqualTo("ITEM-C");
        assertThat(queue.get(2).priority()).isEqualTo("REVIEWED");
        assertThat(queue.get(2).cvi()).isEqualTo(1.0); // 2 out of 2 valid ratings >= 3
        assertThat(queue.get(2).validReviews()).isEqualTo(2);
        assertThat(queue.get(2).totalReviews()).isEqualTo(3);
    }

    @Test
    void saveResolutionStoresAnalystDecision() {
        UUID analystId = UUID.randomUUID();
        when(tenantAccessGuard.getCurrentUserId()).thenReturn(analystId);
        when(resolutionRepository.findByTargetIdAndTargetVersion("ITEM-A", "1.0")).thenReturn(Optional.empty());

        when(resolutionRepository.saveAndFlush(any(ReviewResolution.class))).thenAnswer(inv -> {
            ReviewResolution res = inv.getArgument(0);
            res.setId(UUID.randomUUID());
            return res;
        });

        ResolutionResponse response = itemReviewService.saveResolution(
                new SaveResolutionRequest("ITEM-A", "1.0", ResolutionAction.READY_FOR_PILOT_REVIEW, "Resolved consensus")
        );

        assertThat(response.action()).isEqualTo(ResolutionAction.READY_FOR_PILOT_REVIEW);
        assertThat(response.analystUserId()).isEqualTo(analystId);
    }

    @Test
    void saveReviewSubmittedSyncsDecisionToAssessmentServiceAndFiltersQueueByAge() {
        AssessmentSyncClient syncClient = org.mockito.Mockito.mock(AssessmentSyncClient.class);
        ItemReviewService syncedService = new ItemReviewService(
                reviewRepository, historyRepository, resolutionRepository, tenantAccessGuard, syncClient
        );

        UUID reviewerId = UUID.randomUUID();
        when(tenantAccessGuard.getCurrentUserId()).thenReturn(reviewerId);
        when(reviewRepository.findByReviewerUserIdAndKindAndTargetIdAndTargetVersion(
                reviewerId, ReviewKind.ITEM, "Q-BAND-A-01", "1.0"
        )).thenReturn(Optional.empty());
        when(reviewRepository.saveAndFlush(any(ItemReview.class))).thenAnswer(inv -> {
            ItemReview r = inv.getArgument(0);
            r.setId(UUID.randomUUID());
            return r;
        });

        SaveReviewRequest req = new SaveReviewRequest(
                UUID.randomUUID(), "1.0", ReviewStatus.SUBMITTED, null, 4, false, false, false,
                "ACCEPTED", "Approved for 8-12", null,
                ir.atlasminds.consulting.domain.enums.ReviewDecision.ACCEPTED, 8, 12
        );
        syncedService.saveReview(ReviewKind.ITEM, "Q-BAND-A-01", req);

        verify(syncClient).syncQuestionDecision(
                "Q-BAND-A-01",
                ir.atlasminds.consulting.domain.enums.ReviewDecision.ACCEPTED,
                "Approved for 8-12"
        );

        ItemReview bandA = new ItemReview(UUID.randomUUID(), reviewerId, ReviewKind.ITEM, "Q-BAND-A-01", "1.0",
                ReviewStatus.SUBMITTED, "{\"decision\":\"ACCEPTED\",\"minAge\":8,\"maxAge\":12,\"notes\":\"ok\"}", 1);
        ItemReview bandB = new ItemReview(UUID.randomUUID(), reviewerId, ReviewKind.ITEM, "Q-BAND-B-01", "1.0",
                ReviewStatus.SUBMITTED, "{\"decision\":\"REJECTED\",\"minAge\":12,\"maxAge\":14,\"notes\":\"bad\"}", 1);
        when(reviewRepository.findAll()).thenReturn(List.of(bandA, bandB));

        List<QueueItemResponse> filtered = syncedService.getReviewQueue(8, 12);
        assertThat(filtered).hasSize(1);
        assertThat(filtered.get(0).targetId()).isEqualTo("Q-BAND-A-01");
        assertThat(filtered.get(0).decision()).isEqualTo("ACCEPTED");
    }
}
