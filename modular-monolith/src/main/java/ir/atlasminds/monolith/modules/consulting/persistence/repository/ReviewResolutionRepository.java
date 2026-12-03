package ir.atlasminds.monolith.modules.consulting.persistence.repository;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.ReviewResolution;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.domain.Pageable;
import jakarta.persistence.LockModeType;
import java.time.Instant;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ReviewResolutionRepository extends JpaRepository<ReviewResolution, UUID> {

    Optional<ReviewResolution> findByTargetIdAndTargetVersion(String targetId, String targetVersion);

    List<ReviewResolution> findByTargetId(String targetId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from ReviewResolution r where r.syncPending = true and r.syncNextAttemptAt <= :now order by r.syncNextAttemptAt, r.createdAt")
    List<ReviewResolution> findPendingSync(Instant now, Pageable pageable);
}
