package ir.atlasminds.monolith.modules.auth.persistence.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity @Table(name = "school_transfer_requests") @Getter @Setter
public class SchoolTransferEntity {
    @Id private UUID id;
    @Column(name = "student_id", nullable = false) private UUID studentId;
    @Column(name = "source_school_id", nullable = false) private UUID sourceSchoolId;
    @Column(name = "destination_school_id", nullable = false) private UUID destinationSchoolId;
    @Column(name = "parent_id") private UUID parentId;
    @Column(nullable = false, length = 32) private String status;
    @Column(length = 1000) private String note;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
}
