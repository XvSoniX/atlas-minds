package ir.atlasminds.monolith.modules.auth.persistence.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "mobile_otp_challenges")
@Getter
@Setter
public class MobileOtpEntity {
    @Id
    @Column(name = "application_id")
    private UUID applicationId;
    @Column(nullable = false, length = 11)
    private String mobile;
    @Column(name = "code_hash", nullable = false, length = 255)
    private String codeHash;
    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;
    @Column(name = "issued_at", nullable = false)
    private Instant issuedAt;
    @Column(nullable = false)
    private int attempts;
}
