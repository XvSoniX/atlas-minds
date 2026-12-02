package ir.atlasminds.monolith.modules.auth.application.service.impl;

import ir.atlasminds.monolith.modules.auth.application.service.PasswordResetNotifier;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnExpression("'${spring.mail.host:}'.isBlank()")
@Slf4j
public class UnconfiguredPasswordResetNotifier implements PasswordResetNotifier {

    /**
     * Records that delivery was skipped. The email and the raw token are intentionally omitted.
     */
    @Override
    public void notify(String email, String rawToken) {
        log.debug("Password reset notification was not delivered because no mail provider is configured");
    }
}
