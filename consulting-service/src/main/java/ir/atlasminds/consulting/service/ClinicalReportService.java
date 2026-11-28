package ir.atlasminds.consulting.service;

import ir.atlasminds.consulting.domain.entity.ClinicalReport;
import ir.atlasminds.consulting.domain.entity.ExamineeProfile;
import ir.atlasminds.consulting.domain.enums.ReportStatus;
import ir.atlasminds.consulting.dto.ClinicalReportResponse;
import ir.atlasminds.consulting.dto.CreateReportRequest;
import ir.atlasminds.consulting.dto.ParentReportResponse;
import ir.atlasminds.consulting.dto.SignReportRequest;
import ir.atlasminds.consulting.exception.BusinessRuleException;
import ir.atlasminds.consulting.exception.DuplicateResourceException;
import ir.atlasminds.consulting.exception.ResourceNotFoundException;
import ir.atlasminds.consulting.exception.TenantAccessDeniedException;
import ir.atlasminds.consulting.repository.ClinicalReportRepository;
import ir.atlasminds.consulting.repository.ExamineeProfileRepository;
import ir.atlasminds.consulting.repository.OrganizationMemberRepository;
import ir.atlasminds.consulting.repository.ParentalConsentRepository;
import ir.atlasminds.consulting.security.TenantAccessGuard;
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

    @Transactional
    public ClinicalReportResponse createReport(CreateReportRequest request) {
        tenantAccessGuard.requireActiveMember(request.orgId());

        if (reportRepository.findByAssessmentSessionId(request.assessmentSessionId()).isPresent()) {
            throw new DuplicateResourceException("Report already exists for assessment session " + request.assessmentSessionId());
        }

        ReportStatus initialStatus = request.status() != null ? request.status() : ReportStatus.DRAFT_REVIEW_REQUIRED;

        ClinicalReport report = new ClinicalReport(
                request.orgId(),
                request.examineeId(),
                request.assessmentSessionId(),
                request.deterministicPayloadJson(),
                initialStatus
        );
        ClinicalReport saved = reportRepository.saveAndFlush(report);
        return ClinicalReportResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<ClinicalReportResponse> getPendingReports(UUID orgId) {
        tenantAccessGuard.requireActiveMember(orgId);
        List<ReportStatus> pendingStatuses = List.of(ReportStatus.DRAFT_REVIEW_REQUIRED, ReportStatus.CLINICIAN_REVIEW);
        return reportRepository.findByOrgIdAndStatusIn(orgId, pendingStatuses).stream()
                .map(ClinicalReportResponse::from)
                .toList();
    }

    @Transactional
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

    @Transactional(readOnly = true)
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

        // Hard gate: active consent
        if (!consentRepository.existsByExamineeIdAndAcceptedTrueAndRevokedAtIsNull(examinee.getId())) {
            throw new BusinessRuleException("Parental consent has been revoked or is not active");
        }

        // Hard gate: HITL signature gate
        if (report.getStatus() != ReportStatus.SIGNED_BY_CLINICIAN) {
            throw new BusinessRuleException("Report is not yet signed and finalized by clinician");
        }

        return ParentReportResponse.from(report);
    }

    @Transactional(readOnly = true)
    public String exportReports(String format) {
        UUID currentUserId = tenantAccessGuard.getCurrentUserId();
        List<UUID> memberOrgIds = memberRepository.findByAuthUserIdAndActiveTrue(currentUserId).stream()
                .map(m -> m.getOrgId())
                .toList();

        List<ClinicalReport> reports;
        if (memberOrgIds.isEmpty()) {
            reports = reportRepository.findAll();
        } else {
            reports = reportRepository.findAll().stream()
                    .filter(r -> memberOrgIds.contains(r.getOrgId()))
                    .toList();
        }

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
