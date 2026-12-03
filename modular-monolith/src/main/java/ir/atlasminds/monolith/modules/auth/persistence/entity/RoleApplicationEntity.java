package ir.atlasminds.monolith.modules.auth.persistence.entity;

import ir.atlasminds.monolith.modules.auth.domain.enums.BusinessRole;
import ir.atlasminds.monolith.modules.auth.domain.enums.RoleRequestStatus;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "role_applications", uniqueConstraints = @UniqueConstraint(name = "uk_role_application_user_role", columnNames = {"user_id", "requested_role"}))
@Getter
@Setter
public class RoleApplicationEntity {
    @Id
    private UUID id;
    @Column(name = "user_id", nullable = false)
    private UUID userId;
    @Enumerated(EnumType.STRING)
    @Column(name = "requested_role", nullable = false, length = 32)
    private BusinessRole requestedRole;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private RoleRequestStatus status;
    @Column(name = "first_name", length = 100)
    private String firstName;
    @Column(name = "last_name", length = 100)
    private String lastName;
    @Column(name = "national_id", length = 10)
    private String nationalId;
    @Column(length = 11)
    private String mobile;
    @Column(name = "mobile_verified", nullable = false)
    private boolean mobileVerified;
    @Column(name = "organization_name", length = 255)
    private String organizationName;
    @Column(name = "document_name", length = 255)
    private String documentName;
    @Column(name = "document_content_type", length = 100)
    private String documentContentType;
    @Column(name = "document_data", columnDefinition = "bytea")
    private byte[] documentData;
    @Column(name = "review_note", length = 1000)
    private String reviewNote;
    @Column(name = "reviewer_id")
    private UUID reviewerId;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
