package ir.atlasminds.monolith.modules.consulting.web.controller;

import ir.atlasminds.monolith.modules.consulting.domain.enums.ReviewKind;
import ir.atlasminds.monolith.modules.consulting.application.dto.ItemReviewResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.QueueItemResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.ResolutionResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.SaveResolutionRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.SaveReviewRequest;
import ir.atlasminds.monolith.modules.consulting.application.service.ItemReviewService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/consulting")
@RequiredArgsConstructor
public class ItemReviewController {

    private final ItemReviewService reviewService;

    @PutMapping("/reviews/{kind}/{targetId}")
    public ItemReviewResponse saveReview(
            @PathVariable ReviewKind kind,
            @PathVariable String targetId,
            @Valid @RequestBody SaveReviewRequest request
    ) {
        return reviewService.saveReview(kind, targetId, request);
    }

    @GetMapping("/reviews/{kind}/{targetId}")
    public ItemReviewResponse getReview(
            @PathVariable ReviewKind kind,
            @PathVariable String targetId,
            @RequestParam(defaultValue = "1.0") String targetVersion
    ) {
        return reviewService.getReview(kind, targetId, targetVersion);
    }

    @GetMapping("/reviews/queue")
    public List<QueueItemResponse> getReviewQueue(@RequestParam UUID orgId) {
        return reviewService.getReviewQueue(orgId);
    }

    @PostMapping("/resolutions")
    @ResponseStatus(HttpStatus.CREATED)
    public ResolutionResponse saveResolution(@Valid @RequestBody SaveResolutionRequest request) {
        return reviewService.saveResolution(request);
    }

    @GetMapping("/resolutions/{targetId}/sync")
    public List<ItemReviewService.SyncStatus> syncStatus(@PathVariable String targetId) {
        return reviewService.getSyncStatus(targetId);
    }
}
