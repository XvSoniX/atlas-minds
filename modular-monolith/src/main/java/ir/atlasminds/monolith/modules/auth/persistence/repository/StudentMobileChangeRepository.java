package ir.atlasminds.monolith.modules.auth.persistence.repository;

import ir.atlasminds.monolith.modules.auth.persistence.entity.StudentMobileChangeEntity;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface StudentMobileChangeRepository extends JpaRepository<StudentMobileChangeEntity, UUID> {
    List<StudentMobileChangeEntity> findByParentIdOrderByCreatedAtDesc(UUID parentId);
    boolean existsByStudentIdAndOldMobileAndStatus(UUID studentId, String oldMobile, String status);
    boolean existsByStudentId(UUID studentId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select change from StudentMobileChangeEntity change where change.id = :id")
    Optional<StudentMobileChangeEntity> findLocked(@Param("id") UUID id);
}
