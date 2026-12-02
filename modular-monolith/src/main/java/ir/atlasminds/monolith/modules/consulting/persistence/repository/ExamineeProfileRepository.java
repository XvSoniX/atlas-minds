package ir.atlasminds.monolith.modules.consulting.persistence.repository;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.ExamineeProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExamineeProfileRepository extends JpaRepository<ExamineeProfile, UUID> {

    Optional<ExamineeProfile> findByPseudonymId(UUID pseudonymId);

    Optional<ExamineeProfile> findByStudentAuthUserId(UUID studentAuthUserId);

    boolean existsByStudentAuthUserId(UUID studentAuthUserId);

    List<ExamineeProfile> findByOrgId(UUID orgId);

    List<ExamineeProfile> findByParentAuthUserId(UUID parentAuthUserId);
}
