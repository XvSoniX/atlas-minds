package ir.atlasminds.monolith.modules.auth.persistence.repository;

import ir.atlasminds.monolith.modules.auth.persistence.entity.CounselorInvitationEntity;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface CounselorInvitationRepository extends JpaRepository<CounselorInvitationEntity, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<CounselorInvitationEntity> findByMobile(String mobile);
}
