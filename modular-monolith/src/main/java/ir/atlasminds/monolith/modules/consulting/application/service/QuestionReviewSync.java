package ir.atlasminds.monolith.modules.consulting.application.service;

import ir.atlasminds.monolith.modules.consulting.persistence.repository.ReviewResolutionRepository;
import ir.atlasminds.monolith.platform.AssessmentReviewClient;
import java.time.Instant;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class QuestionReviewSync {
    private final ReviewResolutionRepository resolutions;
    private final AssessmentReviewClient client;

    public QuestionReviewSync(ReviewResolutionRepository resolutions, AssessmentReviewClient client) {
        this.resolutions = resolutions;
        this.client = client;
    }

    @Scheduled(fixedDelayString = "${ASSESSMENT_SYNC_INTERVAL_MS:5000}")
    @Transactional("consultingTransactionManager")
    public void synchronize() {
        if (!client.isConfigured()) return;
        var pending = resolutions.findPendingSync(Instant.now(), PageRequest.of(0, 1));
        if (pending.isEmpty()) return;
        var resolution = pending.getFirst();
        String decision = switch (resolution.getAction()) {
            case ACCEPTED -> "ACCEPTED";
            case REJECTED -> "REJECTED";
            default -> "NEEDS_REVISION";
        };
        try {
            client.send(resolution.getTargetId(), resolution.getTargetVersion(), decision, resolution.getReason());
            resolution.setSyncPending(false);
            resolution.setSyncNextAttemptAt(null);
            resolution.setSyncLastError(null);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            resolution.setSyncNextAttemptAt(Instant.now().plusSeconds(30));
            resolution.setSyncLastError("Sync interrupted");
        } catch (Exception exception) {
            resolution.setSyncNextAttemptAt(Instant.now().plusSeconds(30));
            resolution.setSyncLastError(exception.getClass().getSimpleName() + ": " +
                    String.valueOf(exception.getMessage()).substring(0, Math.min(400, String.valueOf(exception.getMessage()).length())));
        }
    }
}
