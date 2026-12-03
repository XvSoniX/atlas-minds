package ir.atlasminds.monolith.platform;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

@Component
public class AssessmentReviewClient {
    private final String baseUrl;
    private final String token;
    private final HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(3)).build();
    private final JsonMapper mapper = JsonMapper.builder().build();

    public AssessmentReviewClient(@Value("${ASSESSMENT_SYNC_URL:}") String baseUrl,
                                  @Value("${ASSESSMENT_SYNC_TOKEN:}") String token) {
        this.baseUrl = baseUrl;
        this.token = token;
    }

    public boolean isConfigured() { return !baseUrl.isBlank() && !token.isBlank(); }

    public void send(String targetId, String targetVersion, String decision, String reason) throws Exception {
        String body = mapper.writeValueAsString(Map.of("question_code", targetId, "target_version", targetVersion,
                "decision", decision, "comment", reason));
        var request = HttpRequest.newBuilder(URI.create(baseUrl + "/api/v1/assessments/admin/questions/review-sync"))
                .timeout(Duration.ofSeconds(5)).header("Content-Type", "application/json")
                .header("X-Internal-Service-Token", token)
                .POST(HttpRequest.BodyPublishers.ofString(body)).build();
        var response = client.send(request, HttpResponse.BodyHandlers.discarding());
        if (response.statusCode() < 200 || response.statusCode() >= 300)
            throw new IllegalStateException("Assessment returned HTTP " + response.statusCode());
    }
}
