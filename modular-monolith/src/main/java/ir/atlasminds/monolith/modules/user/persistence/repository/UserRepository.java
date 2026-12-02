package ir.atlasminds.monolith.modules.user.persistence.repository;

import ir.atlasminds.monolith.modules.user.persistence.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository("userProfileRepository")
public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByAuthUserId(UUID authUserId);

    boolean existsByAuthUserId(UUID authUserId);
}
