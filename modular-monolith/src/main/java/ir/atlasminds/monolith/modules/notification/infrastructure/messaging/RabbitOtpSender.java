package ir.atlasminds.monolith.modules.notification.infrastructure.messaging;

import ir.atlasminds.monolith.modules.auth.application.service.OtpSender;
import ir.atlasminds.monolith.modules.notification.api.VerifySmsRequest;
import java.util.List;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Component
@ConditionalOnProperty(name = "atlasminds.notification.sms.enabled", havingValue = "true")
public class RabbitOtpSender implements OtpSender {
    private final RabbitTemplate rabbitTemplate;
    private final ObjectMapper objectMapper;
    private final String queue;
    private final int otpTemplateId;
    private final int passwordResetTemplateId;

    public RabbitOtpSender(RabbitTemplate rabbitTemplate, ObjectMapper objectMapper,
                           @Value("${atlasminds.notification.sms.queue}") String queue,
                           @Value("${atlasminds.notification.sms.otp-template-id}") int otpTemplateId,
                           @Value("${atlasminds.notification.sms.password-reset-template-id}") int passwordResetTemplateId) {
        this.rabbitTemplate = rabbitTemplate;
        this.objectMapper = objectMapper;
        this.queue = queue;
        this.otpTemplateId = otpTemplateId;
        this.passwordResetTemplateId = passwordResetTemplateId;
    }

    @Override
    public void send(String mobile, String code) {
        sendWithTemplate(mobile, code, otpTemplateId);
    }

    @Override
    public void sendPasswordReset(String mobile, String code) {
        sendWithTemplate(mobile, code, passwordResetTemplateId);
    }

    private void sendWithTemplate(String mobile, String code, int templateId) {
        if (templateId <= 0 || mobile == null || mobile.isBlank() || code == null || code.isBlank() || code.length() > 25) {
            throw new IllegalArgumentException("Invalid SMS verification request or template configuration");
        }
        VerifySmsRequest request = new VerifySmsRequest(mobile, templateId,
                List.of(new VerifySmsRequest.Parameter("Code", code)));
        rabbitTemplate.convertAndSend("", queue, objectMapper.writeValueAsString(request));
    }
}
