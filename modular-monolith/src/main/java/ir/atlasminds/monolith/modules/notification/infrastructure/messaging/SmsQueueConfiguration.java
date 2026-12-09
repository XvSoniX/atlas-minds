package ir.atlasminds.monolith.modules.notification.infrastructure.messaging;

import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConditionalOnProperty(name = "atlasminds.notification.sms.enabled", havingValue = "true")
public class SmsQueueConfiguration {
    @Bean
    Queue smsVerifyQueue(@Value("${atlasminds.notification.sms.queue}") String queue,
                         @Value("${atlasminds.notification.sms.dead-letter-queue}") String deadLetterQueue) {
        return QueueBuilder.durable(queue).deadLetterExchange("").deadLetterRoutingKey(deadLetterQueue).build();
    }

    @Bean
    Queue smsDeadLetterQueue(@Value("${atlasminds.notification.sms.dead-letter-queue}") String queue) {
        return QueueBuilder.durable(queue).build();
    }
}
