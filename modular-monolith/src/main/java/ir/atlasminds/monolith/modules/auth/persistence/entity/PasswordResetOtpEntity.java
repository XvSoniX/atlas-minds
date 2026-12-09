package ir.atlasminds.monolith.modules.auth.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "password_reset_otp")
@Getter
@Setter
public class PasswordResetOtpEntity {
    @Id
    @Column(name = "user_id")
    private UUID userId;
    @Column(nullable = false, length = 11)
    private String mobile;
    @Column(name = "code_hash", nullable = false)
    private String codeHash;
    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;
    @Column(nullable = false)
    private int attempts;
}
