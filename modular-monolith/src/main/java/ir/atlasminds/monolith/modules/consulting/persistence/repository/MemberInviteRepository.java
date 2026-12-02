package ir.atlasminds.monolith.modules.consulting.persistence.repository;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.MemberInvite;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface MemberInviteRepository extends JpaRepository<MemberInvite, UUID> {

    Optional<MemberInvite> findByTokenHash(String tokenHash);
}
