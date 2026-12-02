package ir.atlasminds.consulting.service;

import ir.atlasminds.consulting.domain.enums.ReviewDecision;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.LinkedHashMap;
import java.util.Map;

@Slf4j
@Component
public class AssessmentSyncClient {

    private final RestClient restClient;
    private final String baseUrl;
    private final String internalToken;

    public AssessmentSyncClient(
            @Value("${atlasminds.assessment.base-url:http://localhost:8000}") String baseUrl,
            @Value("${atlasminds.assessment.internal-token:atlasminds-internal-sync-token}") String internalToken
    ) {
        this.baseUrl = baseUrl;
        this.internalToken = internalToken;
        this.restClient = RestClient.builder().build();
    }

    public void syncQuestionDecision(String questionCode, ReviewDecision decision, String comment) {
        if (questionCode == null || questionCode.isBlank() || decision == null) {
            return;
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("question_code", questionCode.trim());
        body.put("decision", decision.name());
        if (comment != null && !comment.isBlank()) {
            body.put("comment", comment.trim());
        }
        try {
            restClient.post()
                    .uri(baseUrl + "/api/v1/assessments/admin/questions/review-sync")
                    .header("X-Internal-Service-Token", internalToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
            log.info("Synced question '{}' with decision '{}' to assessment-service", questionCode, decision);
        } catch (Exception ex) {
            log.warn("Failed to sync question '{}' decision '{}' to assessment-service ({}): {}",
                    questionCode, decision, baseUrl, ex.getMessage());
        }
    }
}
