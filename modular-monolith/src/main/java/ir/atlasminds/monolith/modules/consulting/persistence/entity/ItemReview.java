package ir.atlasminds.monolith.modules.consulting.persistence.entity;

import ir.atlasminds.monolith.modules.consulting.domain.enums.ReviewKind;
import ir.atlasminds.monolith.modules.consulting.domain.enums.ReviewStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "item_reviews")
@Getter
@Setter
@NoArgsConstructor
public class ItemReview {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "org_id")
    private UUID orgId;

    @Column(name = "reviewer_user_id", nullable = false)
    private UUID reviewerUserId;

    @Enumerated(EnumType.STRING)
    @Column(name = "kind", nullable = false, length = 32)
    private ReviewKind kind;

    @Column(name = "target_id", nullable = false, length = 100)
    private String targetId;

    @Column(name = "target_version", nullable = false, length = 32)
    private String targetVersion;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 32)
    private ReviewStatus status;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "payload_json", columnDefinition = "jsonb", nullable = false)
    private String payloadJson;

    @Column(name = "revision", nullable = false)
    private int revision = 1;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public ItemReview(UUID orgId, UUID reviewerUserId, ReviewKind kind, String targetId, String targetVersion,
                      ReviewStatus status, String payloadJson, int revision) {
        this.orgId = orgId;
        this.reviewerUserId = reviewerUserId;
        this.kind = kind;
        this.targetId = targetId;
        this.targetVersion = targetVersion;
        this.status = status;
        this.payloadJson = payloadJson;
        this.revision = revision;
    }

    @PrePersist
    void onCreate() {
        if (updatedAt == null) {
            updatedAt = Instant.now();
        }
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }
}
