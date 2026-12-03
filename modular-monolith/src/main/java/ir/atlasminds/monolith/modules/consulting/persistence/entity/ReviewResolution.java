package ir.atlasminds.monolith.modules.consulting.persistence.entity;

import ir.atlasminds.monolith.modules.consulting.domain.enums.ResolutionAction;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "review_resolutions")
@Getter
@Setter
@NoArgsConstructor
public class ReviewResolution {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "target_id", nullable = false, length = 100)
    private String targetId;

    @Column(name = "target_version", nullable = false, length = 32)
    private String targetVersion;

    @Column(name = "analyst_user_id", nullable = false)
    private UUID analystUserId;

    @Enumerated(EnumType.STRING)
    @Column(name = "action", nullable = false, length = 64)
    private ResolutionAction action;

    @Column(name = "reason", nullable = false, columnDefinition = "text")
    private String reason;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "sync_pending", nullable = false)
    private boolean syncPending;

    @Column(name = "sync_next_attempt_at")
    private Instant syncNextAttemptAt;

    @Column(name = "sync_last_error", length = 500)
    private String syncLastError;

    public ReviewResolution(String targetId, String targetVersion, UUID analystUserId, ResolutionAction action, String reason) {
        this.targetId = targetId;
        this.targetVersion = targetVersion;
        this.analystUserId = analystUserId;
        this.action = action;
        this.reason = reason;
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }
}
