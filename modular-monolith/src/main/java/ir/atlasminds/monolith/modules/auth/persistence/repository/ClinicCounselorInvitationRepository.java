package ir.atlasminds.monolith.modules.auth.persistence.repository;

import ir.atlasminds.monolith.modules.auth.persistence.entity.ClinicCounselorInvitationEntity;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ClinicCounselorInvitationRepository extends JpaRepository<ClinicCounselorInvitationEntity, UUID> {
    List<ClinicCounselorInvitationEntity> findByMobileAndStatus(String mobile, String status);
    List<ClinicCounselorInvitationEntity> findByClinicIdOrderByCreatedAtAsc(UUID clinicId);
    List<ClinicCounselorInvitationEntity> findByStatusOrderByCreatedAtAsc(String status);
    List<ClinicCounselorInvitationEntity> findByCounselorIdAndStatusOrderByCreatedAtAsc(UUID counselorId, String status);
    boolean existsByClinicIdAndMobileAndStatusIn(UUID clinicId, String mobile, List<String> statuses);
    boolean existsByClinicIdAndCounselorIdAndStatus(UUID clinicId, UUID counselorId, String status);
    boolean existsByCounselorIdAndStatus(UUID counselorId, String status);
    @Query("select i.clinicId from ClinicCounselorInvitationEntity i where i.id = :id")
    Optional<UUID> findClinicId(@Param("id") UUID id);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from ClinicCounselorInvitationEntity i where i.id = :id")
    Optional<ClinicCounselorInvitationEntity> findLocked(@Param("id") UUID id);
}
