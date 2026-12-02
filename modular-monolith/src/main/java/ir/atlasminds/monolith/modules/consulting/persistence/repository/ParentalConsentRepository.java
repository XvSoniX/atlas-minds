package ir.atlasminds.monolith.modules.consulting.persistence.repository;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.ParentalConsent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ParentalConsentRepository extends JpaRepository<ParentalConsent, UUID> {

    List<ParentalConsent> findByExamineeIdOrderByCreatedAtDesc(UUID examineeId);

    Optional<ParentalConsent> findFirstByExamineeIdAndAcceptedTrueAndRevokedAtIsNullOrderByCreatedAtDesc(UUID examineeId);

    boolean existsByExamineeIdAndAcceptedTrueAndRevokedAtIsNull(UUID examineeId);
}
