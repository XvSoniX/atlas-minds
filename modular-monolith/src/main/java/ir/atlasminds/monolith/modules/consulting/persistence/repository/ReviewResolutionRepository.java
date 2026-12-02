package ir.atlasminds.monolith.modules.consulting.persistence.repository;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.ReviewResolution;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ReviewResolutionRepository extends JpaRepository<ReviewResolution, UUID> {

    Optional<ReviewResolution> findByTargetIdAndTargetVersion(String targetId, String targetVersion);

    List<ReviewResolution> findByTargetId(String targetId);
}
