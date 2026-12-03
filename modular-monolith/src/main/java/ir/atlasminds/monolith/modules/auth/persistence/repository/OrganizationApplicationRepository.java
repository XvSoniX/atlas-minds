package ir.atlasminds.monolith.modules.auth.persistence.repository;

import ir.atlasminds.monolith.modules.auth.domain.enums.RoleRequestStatus;
import ir.atlasminds.monolith.modules.auth.persistence.entity.OrganizationApplicationEntity;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OrganizationApplicationRepository extends JpaRepository<OrganizationApplicationEntity, UUID> {
    List<OrganizationApplicationEntity> findByManagerIdOrderByCreatedAtAsc(UUID managerId);
    List<OrganizationApplicationEntity> findByStatusOrderByUpdatedAtAsc(RoleRequestStatus status);
    List<OrganizationApplicationEntity> findByKindAndStatusOrderByNameAsc(String kind, RoleRequestStatus status);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from OrganizationApplicationEntity a where a.id = :id")
    Optional<OrganizationApplicationEntity> findLocked(@Param("id") UUID id);
}
