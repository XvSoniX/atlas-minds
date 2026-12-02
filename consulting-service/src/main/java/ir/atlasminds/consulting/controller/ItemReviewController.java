package ir.atlasminds.consulting.controller;

import ir.atlasminds.consulting.domain.enums.ReviewKind;
import ir.atlasminds.consulting.dto.ItemReviewResponse;
import ir.atlasminds.consulting.dto.QueueItemResponse;
import ir.atlasminds.consulting.dto.ResolutionResponse;
import ir.atlasminds.consulting.dto.SaveResolutionRequest;
import ir.atlasminds.consulting.dto.SaveReviewRequest;
import ir.atlasminds.consulting.service.ItemReviewService;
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
    public List<QueueItemResponse> getReviewQueue(
            @RequestParam(required = false) Integer minAge,
            @RequestParam(required = false) Integer maxAge
    ) {
        if (minAge == null && maxAge == null) {
            return reviewService.getReviewQueue();
        }
        return reviewService.getReviewQueue(minAge, maxAge);
    }

    @PostMapping("/resolutions")
    @ResponseStatus(HttpStatus.CREATED)
    public ResolutionResponse saveResolution(@Valid @RequestBody SaveResolutionRequest request) {
        return reviewService.saveResolution(request);
    }
}
