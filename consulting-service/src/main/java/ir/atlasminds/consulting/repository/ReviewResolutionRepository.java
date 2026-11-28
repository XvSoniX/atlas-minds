package ir.atlasminds.consulting.repository;

import ir.atlasminds.consulting.domain.entity.ReviewResolution;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ReviewResolutionRepository extends JpaRepository<ReviewResolution, UUID> {

    Optional<ReviewResolution> findByTargetIdAndTargetVersion(String targetId, String targetVersion);

    List<ReviewResolution> findByTargetId(String targetId);
}
