package ir.atlasminds.monolith.modules.consulting.application.service;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.ClinicalReport;
import ir.atlasminds.monolith.modules.consulting.persistence.entity.ExamineeProfile;
import ir.atlasminds.monolith.modules.consulting.domain.enums.ReportStatus;
import ir.atlasminds.monolith.modules.consulting.application.dto.ClinicalReportResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.CreateReportRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.ParentReportResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.ParentReportSummaryResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.SignReportRequest;
import ir.atlasminds.monolith.modules.consulting.application.exception.BusinessRuleException;
import ir.atlasminds.monolith.modules.consulting.application.exception.DuplicateResourceException;
import ir.atlasminds.monolith.modules.consulting.application.exception.ReportAccessDeniedException;
import ir.atlasminds.monolith.modules.consulting.application.exception.ReportNotSignedException;
import ir.atlasminds.monolith.modules.consulting.application.exception.ResourceNotFoundException;
import ir.atlasminds.monolith.modules.consulting.application.exception.TenantAccessDeniedException;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.ClinicalReportRepository;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.ExamineeProfileRepository;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.OrganizationMemberRepository;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.ParentalConsentRepository;
import ir.atlasminds.monolith.modules.consulting.application.security.TenantAccessGuard;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ClinicalReportService {

    private final ClinicalReportRepository reportRepository;
    private final ExamineeProfileRepository examineeRepository;
    private final ParentalConsentRepository consentRepository;
    private final OrganizationMemberRepository memberRepository;
    private final TenantAccessGuard tenantAccessGuard;

    @Transactional("consultingTransactionManager")
    public ClinicalReportResponse createReport(CreateReportRequest request) {
        tenantAccessGuard.requireActiveMember(request.orgId());

        if (reportRepository.findByAssessmentSessionId(request.assessmentSessionId()).isPresent()) {
            throw new DuplicateResourceException("Report already exists for assessment session " + request.assessmentSessionId());
        }

        ExamineeProfile examinee = examineeRepository.findById(request.examineeId())
                .orElseThrow(() -> new ResourceNotFoundException("Examinee profile not found with id " + request.examineeId()));
        if (!examinee.getOrgId().equals(request.orgId())) {
            throw new BusinessRuleException("Examinee does not belong to this organization");
        }
        String payload = ReportPayloadGuard.prepareReportPayload(
                request.deterministicPayloadJson(),
                examinee.getPseudonymId()
        );

        ClinicalReport report = new ClinicalReport(
                request.orgId(),
                request.examineeId(),
                request.assessmentSessionId(),
                payload,
                ReportStatus.DRAFT_REVIEW_REQUIRED
        );
        ClinicalReport saved = reportRepository.saveAndFlush(report);
        return ClinicalReportResponse.from(saved);
    }

    @Transactional(transactionManager = "consultingTransactionManager", readOnly = true)
    public List<ClinicalReportResponse> getPendingReports(UUID orgId) {
        tenantAccessGuard.requireActiveMember(orgId);
        List<ReportStatus> pendingStatuses = List.of(ReportStatus.DRAFT_REVIEW_REQUIRED, ReportStatus.CLINICIAN_REVIEW);
        return reportRepository.findByOrgIdAndStatusIn(orgId, pendingStatuses).stream()
                .map(ClinicalReportResponse::from)
                .toList();
    }

    @Transactional("consultingTransactionManager")
    public ClinicalReportResponse signReport(UUID reportId, SignReportRequest request) {
        UUID clinicianUserId = tenantAccessGuard.getCurrentUserId();

        ClinicalReport report = reportRepository.findById(reportId)
                .orElseThrow(() -> new ResourceNotFoundException("Report not found with id " + reportId));

        tenantAccessGuard.requireActiveMember(report.getOrgId());

        // Verify active parental consent exists
        if (!consentRepository.existsByExamineeIdAndAcceptedTrueAndRevokedAtIsNull(report.getExamineeId())) {
            throw new BusinessRuleException("Cannot sign report: Active parental consent is required");
        }

        report.setClinicianNotes(request.clinicianNotes());
        report.setEditedNarrative(request.editedNarrative());
        report.setStatus(ReportStatus.SIGNED_BY_CLINICIAN);
        report.setSignedByUserId(clinicianUserId);
        report.setSignedAt(Instant.now());

        ClinicalReport saved = reportRepository.saveAndFlush(report);
        return ClinicalReportResponse.from(saved);
    }

    @Transactional(transactionManager = "consultingTransactionManager", readOnly = true)
    public List<ParentReportSummaryResponse> listReportsForParent() {
        UUID currentUserId = tenantAccessGuard.getCurrentUserId();
        List<UUID> examineeIds = examineeRepository.findByParentAuthUserId(currentUserId).stream()
                .map(ExamineeProfile::getId)
                .toList();
        if (examineeIds.isEmpty()) {
            return List.of();
        }
        return reportRepository.findByExamineeIdIn(examineeIds).stream()
                .map(ParentReportSummaryResponse::from)
                .toList();
    }

    @Transactional(transactionManager = "consultingTransactionManager", readOnly = true)
    public ParentReportResponse getReportForParent(UUID reportId) {
        UUID currentUserId = tenantAccessGuard.getCurrentUserId();

        ClinicalReport report = reportRepository.findById(reportId)
                .orElseThrow(() -> new ResourceNotFoundException("Report not found with id " + reportId));

        ExamineeProfile examinee = examineeRepository.findById(report.getExamineeId())
                .orElseThrow(() -> new ResourceNotFoundException("Examinee profile not found"));

        // Hard gate: parent ownership
        if (!examinee.getParentAuthUserId().equals(currentUserId)) {
            throw new TenantAccessDeniedException("User is not the registered parent for this examinee report");
        }

        if (!consentRepository.existsByExamineeIdAndAcceptedTrueAndRevokedAtIsNull(examinee.getId())) {
            throw new ReportAccessDeniedException("Parental consent has been revoked or is not active");
        }

        if (report.getStatus() != ReportStatus.SIGNED_BY_CLINICIAN) {
            throw new ReportNotSignedException("Report is not yet signed and finalized by clinician");
        }

        return ParentReportResponse.from(report);
    }

    @Transactional(transactionManager = "consultingTransactionManager", readOnly = true)
    public String exportReports(String format) {
        UUID currentUserId = tenantAccessGuard.getCurrentUserId();
        List<UUID> memberOrgIds = memberRepository.findByAuthUserIdAndActiveTrue(currentUserId).stream()
                .map(m -> m.getOrgId())
                .toList();

        if (memberOrgIds.isEmpty()) {
            return "csv".equalsIgnoreCase(format)
                    ? "id,orgId,examineeId,assessmentSessionId,status,signedAt\n"
                    : "[]";
        }

        List<ClinicalReport> reports = reportRepository.findByOrgIdIn(memberOrgIds);

        if ("csv".equalsIgnoreCase(format)) {
            StringBuilder sb = new StringBuilder();
            sb.append("id,orgId,examineeId,assessmentSessionId,status,signedAt\n");
            for (ClinicalReport r : reports) {
                sb.append(r.getId()).append(",")
                        .append(r.getOrgId()).append(",")
                        .append(r.getExamineeId()).append(",")
                        .append(r.getAssessmentSessionId()).append(",")
                        .append(r.getStatus()).append(",")
                        .append(r.getSignedAt() != null ? r.getSignedAt().toString() : "").append("\n");
            }
            return sb.toString();
        }

        // Default JSON
        return "[" + String.join(",", reports.stream()
                .map(r -> "{\"id\":\"" + r.getId() + "\",\"orgId\":\"" + r.getOrgId() + "\",\"status\":\"" + r.getStatus() + "\"}")
                .toList()) + "]";
    }
}
