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
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "family_contexts")
@Getter
@Setter
@NoArgsConstructor
public class FamilyContext {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "examinee_id", nullable = false)
    private UUID examineeId;

    @Column(name = "assessment_session_id")
    private UUID assessmentSessionId;

    @Column(name = "form_version", nullable = false, length = 32)
    private String formVersion;

    @Column(name = "version_no", nullable = false)
    private int versionNo = 1;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "answers_json", columnDefinition = "jsonb", nullable = false)
    private String answersJson;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public FamilyContext(UUID examineeId, UUID assessmentSessionId, String formVersion, int versionNo, String answersJson) {
        this.examineeId = examineeId;
        this.assessmentSessionId = assessmentSessionId;
        this.formVersion = formVersion;
        this.versionNo = versionNo;
        this.answersJson = answersJson;
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }
}
