package ir.atlasminds.monolith.modules.consulting.persistence.repository;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.FamilyContext;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FamilyContextRepository extends JpaRepository<FamilyContext, UUID> {

    List<FamilyContext> findByExamineeIdOrderByCreatedAtDesc(UUID examineeId);

    Optional<FamilyContext> findByAssessmentSessionId(UUID assessmentSessionId);
}
