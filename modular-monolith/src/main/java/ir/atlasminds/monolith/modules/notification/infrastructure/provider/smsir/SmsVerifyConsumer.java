package ir.atlasminds.monolith.modules.notification.infrastructure.provider.smsir;

import ir.atlasminds.monolith.modules.notification.api.VerifySmsRequest;
import ir.atlasminds.monolith.modules.notification.api.VerifySmsResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.ObjectMapper;

@Component
@ConditionalOnProperty(name = "atlasminds.notification.sms.enabled", havingValue = "true")
public class SmsVerifyConsumer {
    private static final Logger log = LoggerFactory.getLogger(SmsVerifyConsumer.class);
    private final RestClient client;
    private final ObjectMapper objectMapper;
    private final String apiKey;

    public SmsVerifyConsumer(RestClient.Builder builder, ObjectMapper objectMapper,
                             @Value("${atlasminds.notification.sms.url}") String url,
                             @Value("${atlasminds.notification.sms.api-key}") String apiKey) {
        if (apiKey.isBlank()) {
            throw new IllegalStateException("SMS_IR_API_KEY must be configured when SMS is enabled");
        }
        this.client = builder.baseUrl(url).build();
        this.objectMapper = objectMapper;
        this.apiKey = apiKey;
    }

    @RabbitListener(queues = "${atlasminds.notification.sms.queue}")
    public void send(String message) {
        VerifySmsRequest request = objectMapper.readValue(message, VerifySmsRequest.class);
        VerifySmsResponse response = client.post().contentType(MediaType.APPLICATION_JSON)
                .header("X-API-KEY", apiKey).body(request).retrieve().body(VerifySmsResponse.class);
        if (response == null || response.status() != 1 || response.data() == null) {
            log.error("SMS provider rejected verification request");
            throw new IllegalStateException("SMS provider rejected verification request");
        }
        log.info("Verification SMS accepted by provider: messageId={}", response.data().messageId());
    }
}
