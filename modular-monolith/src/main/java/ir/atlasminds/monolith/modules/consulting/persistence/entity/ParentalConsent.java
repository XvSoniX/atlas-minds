package ir.atlasminds.monolith.modules.consulting.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
@Table(name = "parental_consents")
@Getter
@Setter
@NoArgsConstructor
public class ParentalConsent {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "org_id", nullable = false)
    private UUID orgId;

    @Column(name = "examinee_id", nullable = false)
    private UUID examineeId;

    @Column(name = "parent_auth_user_id", nullable = false)
    private UUID parentAuthUserId;

    @Column(name = "consent_version", nullable = false, length = 32)
    private String consentVersion;

    @Column(name = "accepted", nullable = false)
    private boolean accepted;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    @Column(name = "client_ip", length = 45)
    private String clientIp;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public ParentalConsent(UUID orgId, UUID examineeId, UUID parentAuthUserId, String consentVersion, boolean accepted, String clientIp) {
        this.orgId = orgId;
        this.examineeId = examineeId;
        this.parentAuthUserId = parentAuthUserId;
        this.consentVersion = consentVersion;
        this.accepted = accepted;
        this.clientIp = clientIp;
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }

    public boolean isActive() {
        return accepted && revokedAt == null;
    }

    public void revoke() {
        this.revokedAt = Instant.now();
    }
}
