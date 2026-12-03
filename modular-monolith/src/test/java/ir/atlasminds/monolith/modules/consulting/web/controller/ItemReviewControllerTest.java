package ir.atlasminds.monolith.modules.consulting.web.controller;

import ir.atlasminds.monolith.modules.consulting.domain.enums.ResolutionAction;
import ir.atlasminds.monolith.modules.consulting.domain.enums.ReviewKind;
import ir.atlasminds.monolith.modules.consulting.domain.enums.ReviewStatus;
import ir.atlasminds.monolith.modules.consulting.application.dto.ItemReviewResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.QueueItemResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.ResolutionResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.SaveResolutionRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.SaveReviewRequest;
import ir.atlasminds.monolith.modules.consulting.application.exception.ConsultingExceptionHandler;
import ir.atlasminds.monolith.modules.consulting.application.exception.RevisionConflictException;
import ir.atlasminds.monolith.modules.consulting.application.service.ItemReviewService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class ItemReviewControllerTest {

    @Mock
    private ItemReviewService reviewService;

    private MockMvc mockMvc;
    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new ItemReviewController(reviewService))
                .setControllerAdvice(new ConsultingExceptionHandler())
                .build();
    }

    @Test
    void saveReviewReturns200Ok() throws Exception {
        UUID reviewId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        SaveReviewRequest request = new SaveReviewRequest(orgId, "1.0", ReviewStatus.SUBMITTED, null, 4, false, false, false, "ACCEPT", "Good item", null);
        ItemReviewResponse response = new ItemReviewResponse(reviewId, orgId, userId, ReviewKind.ITEM, "ITEM-01", "1.0", ReviewStatus.SUBMITTED, "{}", 1, Instant.now());

        when(reviewService.saveReview(eq(ReviewKind.ITEM), eq("ITEM-01"), any())).thenReturn(response);

        mockMvc.perform(put("/api/v1/consulting/reviews/ITEM/ITEM-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(reviewId.toString()))
                .andExpect(jsonPath("$.revision").value(1));
    }

    @Test
    void saveReviewConflictReturns409ProblemDetail() throws Exception {
        SaveReviewRequest request = new SaveReviewRequest(UUID.randomUUID(), "1.0", ReviewStatus.SUBMITTED, 1, 4, false, false, false, null, null, null);

        when(reviewService.saveReview(eq(ReviewKind.ITEM), eq("ITEM-01"), any()))
                .thenThrow(new RevisionConflictException("Revision conflict. Expected: 1, but was: 2"));

        mockMvc.perform(put("/api/v1/consulting/reviews/ITEM/ITEM-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.isSuccess").value(false))
                .andExpect(jsonPath("$.errorCode").value("REVISION_CONFLICT"));
    }

    @Test
    void getReviewQueueReturns200OkWithList() throws Exception {
        QueueItemResponse item = new QueueItemResponse("ITEM-01", "1.0", "CRITICAL", 0.75, 4, 3, 1);
        UUID orgId = UUID.randomUUID();
        when(reviewService.getReviewQueue(orgId)).thenReturn(List.of(item));

        mockMvc.perform(get("/api/v1/consulting/reviews/queue").param("orgId", orgId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].targetId").value("ITEM-01"))
                .andExpect(jsonPath("$[0].priority").value("CRITICAL"))
                .andExpect(jsonPath("$[0].cvi").value(0.75));
    }

    @Test
    void saveResolutionReturns201Created() throws Exception {
        SaveResolutionRequest request = new SaveResolutionRequest("ITEM-01", "1.0", ResolutionAction.READY_FOR_PILOT_REVIEW, "Consensus reached");
        ResolutionResponse response = new ResolutionResponse(UUID.randomUUID(), "ITEM-01", "1.0", UUID.randomUUID(), ResolutionAction.READY_FOR_PILOT_REVIEW, "Consensus reached", Instant.now());

        when(reviewService.saveResolution(any())).thenReturn(response);

        mockMvc.perform(post("/api/v1/consulting/resolutions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.action").value("READY_FOR_PILOT_REVIEW"));
    }
}
