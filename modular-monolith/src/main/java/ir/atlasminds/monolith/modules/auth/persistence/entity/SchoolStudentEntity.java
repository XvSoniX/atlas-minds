package ir.atlasminds.monolith.modules.auth.persistence.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity @Table(name = "school_students") @Getter @Setter
public class SchoolStudentEntity {
    @Id private UUID id;
    @Column(name = "school_id", nullable = false) private UUID schoolId;
    @Column(name = "first_name", nullable = false, length = 100) private String firstName;
    @Column(name = "last_name", nullable = false, length = 100) private String lastName;
    @Column(name = "national_id", nullable = false, unique = true, length = 10) private String nationalId;
    @Column(name = "parent_mobile_one", nullable = false, length = 11) private String parentMobileOne;
    @Column(name = "parent_mobile_two", length = 11) private String parentMobileTwo;
    @Column(name = "birth_date") private LocalDate birthDate;
    @Column(name = "birth_jalali", length = 10) private String birthJalali;
    @Column(name = "mock_payment", nullable = false) private boolean mockPayment;
    @Column(nullable = false) private boolean active = true;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
}
