package ir.atlasminds.monolith.modules.auth.persistence.repository;

import ir.atlasminds.monolith.modules.auth.persistence.entity.CredentialEntity;
import ir.atlasminds.monolith.modules.auth.domain.enums.IdentifierTypeEnum;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CredentialRepository extends JpaRepository<CredentialEntity, UUID> {

    Optional<CredentialEntity> findByIdentifierTypeAndIdentifier(
            IdentifierTypeEnum identifierType,
            String identifier
    );

    List<CredentialEntity> findByUser_Id(UUID userId);
}
