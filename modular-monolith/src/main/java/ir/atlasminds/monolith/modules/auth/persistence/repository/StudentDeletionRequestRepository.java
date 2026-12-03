package ir.atlasminds.monolith.modules.auth.persistence.repository;

import ir.atlasminds.monolith.modules.auth.persistence.entity.StudentDeletionRequestEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StudentDeletionRequestRepository extends JpaRepository<StudentDeletionRequestEntity, UUID> {
    List<StudentDeletionRequestEntity> findBySchoolIdOrderByCreatedAtDesc(UUID schoolId);
    List<StudentDeletionRequestEntity> findAllByOrderByCreatedAtDesc();
    boolean existsByStudentIdAndStatus(UUID studentId, String status);
}
