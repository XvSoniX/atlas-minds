package ir.atlasminds.monolith;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import ir.atlasminds.monolith.modules.notification.api.VerifySmsRequest;
import ir.atlasminds.monolith.modules.notification.infrastructure.messaging.RabbitOtpSender;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import tools.jackson.databind.json.JsonMapper;

class RabbitOtpSenderTest {
    @Test
    void publishesVerificationPayload() {
        RabbitTemplate rabbit = org.mockito.Mockito.mock(RabbitTemplate.class);
        JsonMapper mapper = JsonMapper.builder().build();
        RabbitOtpSender sender = new RabbitOtpSender(rabbit, mapper, "verify", 123456, 654321);

        sender.send("9191234567", "12345");

        ArgumentCaptor<String> payload = ArgumentCaptor.forClass(String.class);
        verify(rabbit).convertAndSend(eq(""), eq("verify"), payload.capture());
        VerifySmsRequest request = mapper.readValue(payload.getValue(), VerifySmsRequest.class);
        assertEquals("9191234567", request.mobile());
        assertEquals(123456, request.templateId());
        assertEquals("Code", request.parameters().getFirst().name());
        assertEquals("12345", request.parameters().getFirst().value());
    }

    @Test
    void rejectsInvalidTemplateBeforePublishing() {
        RabbitTemplate rabbit = org.mockito.Mockito.mock(RabbitTemplate.class);
        RabbitOtpSender sender = new RabbitOtpSender(rabbit, JsonMapper.builder().build(), "verify", 0, 654321);

        assertThrows(IllegalArgumentException.class, () -> sender.send("9191234567", "12345"));
        verifyNoInteractions(rabbit);
    }

    @Test
    void publishesPasswordResetWithItsOwnTemplate() {
        RabbitTemplate rabbit = org.mockito.Mockito.mock(RabbitTemplate.class);
        JsonMapper mapper = JsonMapper.builder().build();
        RabbitOtpSender sender = new RabbitOtpSender(rabbit, mapper, "verify", 123456, 654321);

        sender.sendPasswordReset("9191234567", "12345");

        ArgumentCaptor<String> payload = ArgumentCaptor.forClass(String.class);
        verify(rabbit).convertAndSend(eq(""), eq("verify"), payload.capture());
        VerifySmsRequest request = mapper.readValue(payload.getValue(), VerifySmsRequest.class);
        assertEquals(654321, request.templateId());
        assertEquals("12345", request.parameters().getFirst().value());
    }
}
