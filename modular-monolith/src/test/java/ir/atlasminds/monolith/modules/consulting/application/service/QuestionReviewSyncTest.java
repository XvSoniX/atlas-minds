package ir.atlasminds.monolith.modules.consulting.application.service;

import com.sun.net.httpserver.HttpServer;
import ir.atlasminds.monolith.modules.consulting.domain.enums.ResolutionAction;
import ir.atlasminds.monolith.modules.consulting.persistence.entity.ReviewResolution;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.ReviewResolutionRepository;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class QuestionReviewSyncTest {
    @Test
    void sendsLatestDecisionAndRetainsFailedWorkForRetry() throws Exception {
        var repository = mock(ReviewResolutionRepository.class);
        var resolution = new ReviewResolution("Q-1", "1.0", UUID.randomUUID(), ResolutionAction.READY_FOR_PILOT_REVIEW, "review");
        resolution.setSyncPending(true);
        when(repository.findPendingSync(any(), any())).thenReturn(List.of(resolution));
        var requestBody = new AtomicReference<String>();
        var httpStatus = new java.util.concurrent.atomic.AtomicInteger(503);
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/api/v1/assessments/admin/questions/review-sync", exchange -> {
            requestBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            assertThat(exchange.getRequestHeaders().getFirst("X-Internal-Service-Token")).isEqualTo("secret");
            assertThat(exchange.getRequestHeaders().getFirst("Upgrade")).isNull();
            exchange.sendResponseHeaders(httpStatus.get(), -1);
            exchange.close();
        });
        server.start();
        try {
            var client = new ir.atlasminds.monolith.platform.AssessmentReviewClient("http://127.0.0.1:" + server.getAddress().getPort(), "secret");
            var worker = new QuestionReviewSync(repository, client);
            worker.synchronize();
            assertThat(resolution.isSyncPending()).isTrue();
            assertThat(resolution.getSyncLastError()).contains("503");
            assertThat(requestBody.get()).contains("\"decision\":\"NEEDS_REVISION\"").contains("\"target_version\":\"1.0\"");
            httpStatus.set(200);
            resolution.setAction(ResolutionAction.ACCEPTED);
            worker.synchronize();
            assertThat(resolution.isSyncPending()).isFalse();
            assertThat(resolution.getSyncLastError()).isNull();
            assertThat(requestBody.get()).contains("\"decision\":\"ACCEPTED\"");
        } finally {
            server.stop(0);
        }
    }
}
