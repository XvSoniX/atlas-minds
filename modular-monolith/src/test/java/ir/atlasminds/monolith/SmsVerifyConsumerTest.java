package ir.atlasminds.monolith;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpServer;
import ir.atlasminds.monolith.modules.notification.infrastructure.provider.smsir.SmsVerifyConsumer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

class SmsVerifyConsumerTest {
    @Test
    void startsWhenSmsIsEnabledWithoutAnInjectedRestClientBuilder() {
        new ApplicationContextRunner()
                .withBean(ObjectMapper.class, () -> JsonMapper.builder().build())
                .withUserConfiguration(SmsVerifyConsumer.class)
                .withPropertyValues(
                        "atlasminds.notification.sms.enabled=true",
                        "atlasminds.notification.sms.url=http://localhost:12345/verify",
                        "atlasminds.notification.sms.api-key=test-key")
                .run(context -> assertThat(context).hasSingleBean(SmsVerifyConsumer.class));
    }

    @Test
    void sendsVerificationRequestAndReadsProviderResponse() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        AtomicReference<String> requestBody = new AtomicReference<>();
        AtomicReference<String> apiKey = new AtomicReference<>();
        server.createContext("/verify", exchange -> {
            requestBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            apiKey.set(exchange.getRequestHeaders().getFirst("X-API-KEY"));
            byte[] response = "{\"status\":1,\"message\":\"ok\",\"data\":{\"messageId\":123,\"cost\":1}}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, response.length);
            try (var body = exchange.getResponseBody()) {
                body.write(response);
            }
        });
        server.start();
        try {
            SmsVerifyConsumer consumer = new SmsVerifyConsumer(JsonMapper.builder().build(),
                    "http://127.0.0.1:" + server.getAddress().getPort() + "/verify", "test-key");
            consumer.send("{\"mobile\":\"09123456789\",\"templateId\":123,\"parameters\":[{\"name\":\"Code\",\"value\":\"123456\"}]}");
            assertThat(apiKey.get()).isEqualTo("test-key");
            assertThat(requestBody.get()).contains("\"templateId\":123", "\"value\":\"123456\"");
        } finally {
            server.stop(0);
        }
    }
}
