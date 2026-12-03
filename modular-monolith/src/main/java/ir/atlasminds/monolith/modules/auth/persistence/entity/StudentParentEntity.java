package ir.atlasminds.monolith.modules.auth.persistence.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity @Table(name = "student_parents", uniqueConstraints = @UniqueConstraint(columnNames = {"student_id", "parent_id"})) @Getter @Setter
public class StudentParentEntity {
    @Id private UUID id;
    @Column(name = "student_id", nullable = false) private UUID studentId;
    @Column(name = "parent_id", nullable = false) private UUID parentId;
    @Column(name = "linked_mobile", length = 11) private String linkedMobile;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
}
