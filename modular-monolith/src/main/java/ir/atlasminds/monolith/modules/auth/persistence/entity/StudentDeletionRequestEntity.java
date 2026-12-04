package ir.atlasminds.monolith.modules.auth.persistence.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity @Table(name = "student_deletion_requests") @Getter @Setter
public class StudentDeletionRequestEntity {
    @Id private UUID id;
    @Column(name = "student_id", nullable = false) private UUID studentId;
    @Column(name = "school_id", nullable = false) private UUID schoolId;
    @Column(name = "requester_id", nullable = false) private UUID requesterId;
    @Column(nullable = false, length = 1000) private String reason;
    @Column(nullable = false, length = 32) private String status;
    @Column(name = "review_note", length = 1000) private String reviewNote;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "reviewed_at") private Instant reviewedAt;
}
