package ir.atlasminds.monolith.modules.auth.persistence.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "clinic_counselor_invitations")
@Getter
@Setter
public class ClinicCounselorInvitationEntity {
    @Id private UUID id;
    @Column(name = "clinic_id", nullable = false) private UUID clinicId;
    @Column(name = "first_name", nullable = false, length = 100) private String firstName;
    @Column(name = "last_name", nullable = false, length = 100) private String lastName;
    @Column(nullable = false, length = 11) private String mobile;
    @Column(nullable = false, length = 32) private String status;
    @Column(name = "counselor_id") private UUID counselorId;
    @Column(name = "created_by", nullable = false) private UUID createdBy;
    @Column(name = "reviewed_by") private UUID reviewedBy;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
    @Column(name = "review_note", length = 1000) private String reviewNote;
}
