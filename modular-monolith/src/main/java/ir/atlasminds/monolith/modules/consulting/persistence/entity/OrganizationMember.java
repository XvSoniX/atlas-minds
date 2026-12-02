package ir.atlasminds.monolith.modules.consulting.persistence.entity;

import ir.atlasminds.monolith.modules.consulting.domain.enums.MemberRole;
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
@Table(name = "organization_members")
@Getter
@Setter
@NoArgsConstructor
public class OrganizationMember {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "org_id", nullable = false)
    private UUID orgId;

    @Column(name = "auth_user_id", nullable = false)
    private UUID authUserId;

    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false, length = 64)
    private MemberRole role;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Column(name = "joined_at", nullable = false, updatable = false)
    private Instant joinedAt;

    public OrganizationMember(UUID orgId, UUID authUserId, MemberRole role) {
        this.orgId = orgId;
        this.authUserId = authUserId;
        this.role = role;
        this.active = true;
    }

    @PrePersist
    void onCreate() {
        if (joinedAt == null) {
            joinedAt = Instant.now();
        }
    }
}
