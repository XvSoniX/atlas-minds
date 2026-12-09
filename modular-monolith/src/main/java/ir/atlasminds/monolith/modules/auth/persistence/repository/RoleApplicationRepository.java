package ir.atlasminds.monolith.modules.auth.persistence.repository;

import ir.atlasminds.monolith.modules.auth.domain.enums.BusinessRole;
import ir.atlasminds.monolith.modules.auth.domain.enums.RoleRequestStatus;
import ir.atlasminds.monolith.modules.auth.persistence.entity.RoleApplicationEntity;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RoleApplicationRepository extends JpaRepository<RoleApplicationEntity, UUID> {
    Optional<RoleApplicationEntity> findByUserIdAndRequestedRole(UUID userId, BusinessRole requestedRole);
    boolean existsByUserIdAndRequestedRoleAndStatus(UUID userId, BusinessRole requestedRole, RoleRequestStatus status);
    List<RoleApplicationEntity> findByUserIdOrderByCreatedAtAsc(UUID userId);
    List<RoleApplicationEntity> findByStatusOrderByUpdatedAtAsc(RoleRequestStatus status);
    List<RoleApplicationEntity> findByMobileAndRequestedRoleAndStatus(String mobile, BusinessRole role, RoleRequestStatus status);
    boolean existsByUserIdAndMobileAndMobileVerifiedTrue(UUID userId, String mobile);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from RoleApplicationEntity a where a.id = :id")
    Optional<RoleApplicationEntity> findLocked(@Param("id") UUID id);
}
