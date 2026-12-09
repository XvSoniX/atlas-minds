package ir.atlasminds.monolith.modules.auth.application.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
@ConditionalOnProperty(name = "atlasminds.notification.sms.enabled", havingValue = "false", matchIfMissing = true)
public class DevelopmentOtpSender implements OtpSender {
    private final boolean enabled;

    public DevelopmentOtpSender(@Value("${atlasminds.auth.otp.development-enabled:false}") boolean enabled) {
        this.enabled = enabled;
    }

    @Override
    public void send(String mobile, String code) {
        if (!enabled) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "SMS delivery is not configured");
        }
    }

    @Override
    public void sendPasswordReset(String mobile, String code) {
        send(mobile, code);
    }
}
