package ir.atlasminds.monolith.modules.auth.persistence.repository;

import ir.atlasminds.monolith.modules.auth.persistence.entity.StudentParentEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StudentParentRepository extends JpaRepository<StudentParentEntity, UUID> {
    long countByStudentId(UUID studentId);
    boolean existsByStudentIdAndParentId(UUID studentId, UUID parentId);
    List<StudentParentEntity> findByParentId(UUID parentId);
    List<StudentParentEntity> findByStudentId(UUID studentId);
    boolean existsByStudentId(UUID studentId);
}
