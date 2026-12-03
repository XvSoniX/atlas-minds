package ir.atlasminds.monolith.modules.auth.persistence.repository;

import ir.atlasminds.monolith.modules.auth.persistence.entity.SchoolStudentEntity;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface SchoolStudentRepository extends JpaRepository<SchoolStudentEntity, UUID> {
    List<SchoolStudentEntity> findBySchoolId(UUID schoolId);
    List<SchoolStudentEntity> findBySchoolIdAndActiveTrue(UUID schoolId);
    boolean existsByNationalId(String nationalId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from SchoolStudentEntity s where s.nationalId = :nationalId")
    Optional<SchoolStudentEntity> findLockedByNationalId(@Param("nationalId") String nationalId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from SchoolStudentEntity s where s.id = :id")
    Optional<SchoolStudentEntity> findLocked(@Param("id") UUID id);
}
