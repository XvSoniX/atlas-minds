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
@Table(name = "examinee_profiles")
@Getter
@Setter
@NoArgsConstructor
public class ExamineeProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "org_id", nullable = false)
    private UUID orgId;

    @Column(name = "pseudonym_id", nullable = false, unique = true)
    private UUID pseudonymId;

    @Column(name = "parent_auth_user_id", nullable = false)
    private UUID parentAuthUserId;

    @Column(name = "student_auth_user_id", unique = true)
    private UUID studentAuthUserId;

    @Column(name = "birth_year_month", nullable = false, length = 7)
    private String birthYearMonth;

    @Column(name = "grade_level", nullable = false, length = 32)
    private String gradeLevel;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public ExamineeProfile(UUID orgId, UUID parentAuthUserId, String birthYearMonth, String gradeLevel) {
        this.orgId = orgId;
        this.pseudonymId = UUID.randomUUID();
        this.parentAuthUserId = parentAuthUserId;
        this.birthYearMonth = birthYearMonth;
        this.gradeLevel = gradeLevel;
    }

    @PrePersist
    void onCreate() {
        if (pseudonymId == null) {
            pseudonymId = UUID.randomUUID();
        }
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }
}
