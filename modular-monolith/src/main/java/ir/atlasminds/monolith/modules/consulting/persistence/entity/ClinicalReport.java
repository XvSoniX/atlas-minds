package ir.atlasminds.monolith.modules.consulting.persistence.entity;

import ir.atlasminds.monolith.modules.consulting.domain.enums.ReportStatus;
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
@Table(name = "clinical_reports")
@Getter
@Setter
@NoArgsConstructor
public class ClinicalReport {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "org_id", nullable = false)
    private UUID orgId;

    @Column(name = "examinee_id", nullable = false)
    private UUID examineeId;

    @Column(name = "assessment_session_id", nullable = false, unique = true)
    private UUID assessmentSessionId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "deterministic_payload_json", columnDefinition = "jsonb", nullable = false)
    private String deterministicPayloadJson;

    @Column(name = "clinician_notes", columnDefinition = "text")
    private String clinicianNotes;

    @Column(name = "edited_narrative", columnDefinition = "text")
    private String editedNarrative;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 64)
    private ReportStatus status;

    @Column(name = "signed_by_user_id")
    private UUID signedByUserId;

    @Column(name = "signed_at")
    private Instant signedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public ClinicalReport(UUID orgId, UUID examineeId, UUID assessmentSessionId, String deterministicPayloadJson, ReportStatus status) {
        this.orgId = orgId;
        this.examineeId = examineeId;
        this.assessmentSessionId = assessmentSessionId;
        this.deterministicPayloadJson = deterministicPayloadJson;
        this.status = status;
    }

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (createdAt == null) {
            createdAt = now;
        }
        if (updatedAt == null) {
            updatedAt = now;
        }
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }
}
