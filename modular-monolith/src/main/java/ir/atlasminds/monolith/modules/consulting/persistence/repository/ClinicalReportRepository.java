package ir.atlasminds.monolith.modules.consulting.persistence.repository;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.ClinicalReport;
import ir.atlasminds.monolith.modules.consulting.domain.enums.ReportStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClinicalReportRepository extends JpaRepository<ClinicalReport, UUID> {

    Optional<ClinicalReport> findByAssessmentSessionId(UUID assessmentSessionId);

    List<ClinicalReport> findByOrgIdAndStatusIn(UUID orgId, List<ReportStatus> statuses);

    List<ClinicalReport> findByOrgId(UUID orgId);

    List<ClinicalReport> findByOrgIdIn(Collection<UUID> orgIds);

    List<ClinicalReport> findByExamineeIdIn(Collection<UUID> examineeIds);
}
