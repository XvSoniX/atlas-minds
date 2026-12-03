package ir.atlasminds.monolith.modules.auth.persistence.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity @Table(name = "support_tickets") @Getter @Setter
public class SupportTicketEntity {
    @Id private UUID id;
    @Column(name = "user_id", nullable = false) private UUID userId;
    @Column(nullable = false, length = 160) private String subject;
    @Column(nullable = false, length = 4000) private String message;
    @Column(length = 4000) private String reply;
    @Column(name = "replied_by") private UUID repliedBy;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "replied_at") private Instant repliedAt;
}
