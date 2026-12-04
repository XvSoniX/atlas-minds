package ir.atlasminds.monolith.modules.auth.persistence.repository;

import ir.atlasminds.monolith.modules.auth.persistence.entity.SchoolTransferEntity;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface SchoolTransferRepository extends JpaRepository<SchoolTransferEntity, UUID> {
    List<SchoolTransferEntity> findByParentIdOrderByCreatedAtDesc(UUID parentId);
    List<SchoolTransferEntity> findByStudentIdInOrderByCreatedAtDesc(List<UUID> studentIds);
    List<SchoolTransferEntity> findBySourceSchoolIdOrDestinationSchoolIdOrderByCreatedAtDesc(UUID source, UUID destination);
    boolean existsByStudentIdAndStatusIn(UUID studentId, List<String> statuses);
    boolean existsByStudentId(UUID studentId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from SchoolTransferEntity t where t.id = :id")
    Optional<SchoolTransferEntity> findLocked(@Param("id") UUID id);
}
