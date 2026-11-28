package ir.atlasminds.consulting.repository;

import ir.atlasminds.consulting.domain.entity.SessionQualityRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface SessionQualityRecordRepository extends JpaRepository<SessionQualityRecord, UUID> {

    Optional<SessionQualityRecord> findByAssessmentSessionId(UUID assessmentSessionId);
}
