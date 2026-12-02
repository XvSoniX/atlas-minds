package ir.atlasminds.monolith.modules.consulting.persistence.repository;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.SessionQualityRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface SessionQualityRecordRepository extends JpaRepository<SessionQualityRecord, UUID> {

    Optional<SessionQualityRecord> findByAssessmentSessionId(UUID assessmentSessionId);
}
