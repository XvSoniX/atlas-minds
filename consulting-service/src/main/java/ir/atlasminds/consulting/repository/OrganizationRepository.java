package ir.atlasminds.consulting.repository;

import ir.atlasminds.consulting.domain.entity.Organization;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface OrganizationRepository extends JpaRepository<Organization, UUID> {
}
