package ir.atlasminds.monolith.modules.auth.persistence.repository;

import ir.atlasminds.monolith.modules.auth.persistence.entity.MobileOtpEntity;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MobileOtpRepository extends JpaRepository<MobileOtpEntity, UUID> {
}
