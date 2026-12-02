package ir.atlasminds.monolith.modules.consulting.persistence.entity;

import ir.atlasminds.monolith.modules.consulting.domain.enums.QualityDisposition;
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
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "session_quality_records")
@Getter
@Setter
@NoArgsConstructor
public class SessionQualityRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "assessment_session_id", nullable = false, unique = true)
    private UUID assessmentSessionId;

    @Column(name = "examinee_id", nullable = false)
    private UUID examineeId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "self_report_json", columnDefinition = "jsonb")
    private String selfReportJson;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "observer_events_json", columnDefinition = "jsonb")
    private String observerEventsJson;

    @Enumerated(EnumType.STRING)
    @Column(name = "disposition", nullable = false, length = 32)
    private QualityDisposition disposition;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "reason_codes_json", columnDefinition = "jsonb")
    private String reasonCodesJson;

    @Column(name = "recorded_by_user_id", nullable = false)
    private UUID recordedByUserId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public SessionQualityRecord(UUID assessmentSessionId, UUID examineeId, String selfReportJson,
                                String observerEventsJson, QualityDisposition disposition,
                                String reasonCodesJson, UUID recordedByUserId) {
        this.assessmentSessionId = assessmentSessionId;
        this.examineeId = examineeId;
        this.selfReportJson = selfReportJson;
        this.observerEventsJson = observerEventsJson;
        this.disposition = disposition;
        this.reasonCodesJson = reasonCodesJson;
        this.recordedByUserId = recordedByUserId;
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }
}
