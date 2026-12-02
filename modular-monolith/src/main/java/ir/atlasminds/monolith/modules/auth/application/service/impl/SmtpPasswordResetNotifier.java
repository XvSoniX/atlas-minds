package ir.atlasminds.monolith.modules.auth.application.service.impl;

import ir.atlasminds.monolith.modules.auth.application.service.PasswordResetNotifier;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnExpression("!'${spring.mail.host:}'.isBlank()")
@Slf4j
public class SmtpPasswordResetNotifier implements PasswordResetNotifier {

    private final JavaMailSender mailSender;
    private final String from;

    public SmtpPasswordResetNotifier(
            JavaMailSender mailSender,
            @Value("${atlasminds.auth.mail.from:noreply@localhost}") String from
    ) {
        this.mailSender = mailSender;
        this.from = from;
    }

    @Override
    public void notify(String email, String rawToken) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(email);
        message.setSubject("AtlasMinds password reset");
        message.setText("Use this reset token:\n" + rawToken);
        mailSender.send(message);
        log.info("Password reset email accepted by the mail provider");
    }
}
