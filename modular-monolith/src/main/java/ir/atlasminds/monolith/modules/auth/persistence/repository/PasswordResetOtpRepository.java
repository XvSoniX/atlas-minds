package ir.atlasminds.monolith.modules.auth.persistence.repository;

import ir.atlasminds.monolith.modules.auth.persistence.entity.PasswordResetOtpEntity;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PasswordResetOtpRepository extends JpaRepository<PasswordResetOtpEntity, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select otp from PasswordResetOtpEntity otp where otp.userId = :userId")
    Optional<PasswordResetOtpEntity> findLocked(@Param("userId") UUID userId);
}
