package ir.atlasminds.monolith.modules.consulting.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "business_organization_projections")
public class BusinessOrganizationProjection {
    @Id
    @Column(name = "organization_id")
    private UUID organizationId;
}
