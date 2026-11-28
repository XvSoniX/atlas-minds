package ir.atlasminds.consulting.repository;

import ir.atlasminds.consulting.domain.entity.OrganizationMember;
import ir.atlasminds.consulting.domain.enums.MemberRole;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OrganizationMemberRepository extends JpaRepository<OrganizationMember, UUID> {

    Optional<OrganizationMember> findByOrgIdAndAuthUserIdAndActiveTrue(UUID orgId, UUID authUserId);

    boolean existsByOrgIdAndAuthUserIdAndActiveTrue(UUID orgId, UUID authUserId);

    boolean existsByOrgIdAndAuthUserIdAndRoleAndActiveTrue(UUID orgId, UUID authUserId, MemberRole role);

    List<OrganizationMember> findByAuthUserIdAndActiveTrue(UUID authUserId);

    List<OrganizationMember> findByOrgIdAndActiveTrue(UUID orgId);
}
