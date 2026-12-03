package ir.atlasminds.monolith.modules.auth.persistence.entity;

import ir.atlasminds.monolith.modules.auth.domain.enums.RoleRequestStatus;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "organization_applications")
@Getter
@Setter
public class OrganizationApplicationEntity {
    @Id private UUID id;
    @Column(name = "manager_id", nullable = false) private UUID managerId;
    @Column(nullable = false, length = 16) private String kind;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 32) private RoleRequestStatus status;
    @Column(length = 200) private String name;
    @Column(name = "center_type", length = 100) private String centerType;
    @Column(name = "license_number", length = 100) private String licenseNumber;
    @Column(name = "license_issuer", length = 200) private String licenseIssuer;
    @Column(name = "license_expires_on") private LocalDate licenseExpiresOn;
    @Column(length = 500) private String address;
    @Column(length = 30) private String telephone;
    @Column(name = "document_data", columnDefinition = "bytea") private byte[] documentData;
    @Column(name = "document_content_type", length = 100) private String documentContentType;
    @Column(name = "review_note", length = 1000) private String reviewNote;
    @Column(name = "reviewer_id") private UUID reviewerId;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
}
