package ir.atlasminds.monolith.modules.auth.persistence.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity @Table(name = "student_mobile_change_requests") @Getter @Setter
public class StudentMobileChangeEntity {
    @Id private UUID id;
    @Column(name = "student_id", nullable = false) private UUID studentId;
    @Column(name = "school_id", nullable = false) private UUID schoolId;
    @Column(name = "parent_id", nullable = false) private UUID parentId;
    @Column(name = "old_mobile", nullable = false, length = 11) private String oldMobile;
    @Column(name = "new_mobile", nullable = false, length = 11) private String newMobile;
    @Column(nullable = false, length = 32) private String status;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
}
