package ir.atlasminds.consulting.service;

import ir.atlasminds.consulting.domain.entity.ClinicalReport;
import ir.atlasminds.consulting.domain.entity.ExamineeProfile;
import ir.atlasminds.consulting.domain.entity.OrganizationMember;
import ir.atlasminds.consulting.domain.enums.MemberRole;
import ir.atlasminds.consulting.domain.enums.ReportStatus;
import ir.atlasminds.consulting.dto.ClinicalReportResponse;
import ir.atlasminds.consulting.dto.CreateReportRequest;
import ir.atlasminds.consulting.dto.ParentReportResponse;
import ir.atlasminds.consulting.dto.SignReportRequest;
import ir.atlasminds.consulting.exception.BusinessRuleException;
import ir.atlasminds.consulting.exception.DuplicateResourceException;
import ir.atlasminds.consulting.exception.ReportAccessDeniedException;
import ir.atlasminds.consulting.exception.ReportNotSignedException;
import ir.atlasminds.consulting.exception.TenantAccessDeniedException;
import ir.atlasminds.consulting.repository.ClinicalReportRepository;
import ir.atlasminds.consulting.repository.ExamineeProfileRepository;
import ir.atlasminds.consulting.repository.OrganizationMemberRepository;
import ir.atlasminds.consulting.repository.ParentalConsentRepository;
import ir.atlasminds.consulting.security.TenantAccessGuard;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.mockito.ArgumentCaptor;

@ExtendWith(MockitoExtension.class)
class ClinicalReportServiceTest {

    @Mock
    private ClinicalReportRepository reportRepository;
    @Mock
    private ExamineeProfileRepository examineeRepository;
    @Mock
    private ParentalConsentRepository consentRepository;
    @Mock
    private OrganizationMemberRepository memberRepository;
    @Mock
    private TenantAccessGuard tenantAccessGuard;

    private ClinicalReportService reportService;

    @BeforeEach
    void setUp() {
        reportService = new ClinicalReportService(
                reportRepository, examineeRepository, consentRepository, memberRepository, tenantAccessGuard
        );
    }

    @Test
    void createReportSucceedsWhenNoDuplicate() {
        UUID orgId = UUID.randomUUID();
        UUID examineeId = UUID.randomUUID();
        UUID sessionId = UUID.randomUUID();

        ExamineeProfile examinee = new ExamineeProfile(orgId, UUID.randomUUID(), "2015-05", "4th");
        examinee.setId(examineeId);

        when(reportRepository.findByAssessmentSessionId(sessionId)).thenReturn(Optional.empty());
        when(examineeRepository.findById(examineeId)).thenReturn(Optional.of(examinee));
        when(reportRepository.saveAndFlush(any(ClinicalReport.class))).thenAnswer(inv -> {
            ClinicalReport r = inv.getArgument(0);
            r.setId(UUID.randomUUID());
            return r;
        });

        ClinicalReportResponse response = reportService.createReport(
                new CreateReportRequest(orgId, examineeId, sessionId, "{\"score\": 85}", null)
        );

        ArgumentCaptor<ClinicalReport> saved = ArgumentCaptor.forClass(ClinicalReport.class);
        verify(reportRepository).saveAndFlush(saved.capture());
        assertThat(response.status()).isEqualTo(ReportStatus.DRAFT_REVIEW_REQUIRED);
        assertThat(response.orgId()).isEqualTo(orgId);
        assertThat(saved.getValue().getDeterministicPayloadJson()).contains(examinee.getPseudonymId().toString());
        assertThat(saved.getValue().getDeterministicPayloadJson()).doesNotContain("school");
        verify(tenantAccessGuard).requireActiveMember(orgId);
    }

    @Test
    void createReportStripsIdentityAndForcesDraft() {
        UUID orgId = UUID.randomUUID();
        UUID examineeId = UUID.randomUUID();
        ExamineeProfile examinee = new ExamineeProfile(orgId, UUID.randomUUID(), "2015-05", "4th");
        examinee.setId(examineeId);
        when(reportRepository.findByAssessmentSessionId(any())).thenReturn(Optional.empty());
        when(examineeRepository.findById(examineeId)).thenReturn(Optional.of(examinee));

        assertThatThrownBy(() -> reportService.createReport(
                new CreateReportRequest(
                        orgId,
                        examineeId,
                        UUID.randomUUID(),
                        "{\"score\":85,\"name\":\"child\",\"school\":\"x\"}",
                        ReportStatus.SIGNED_BY_CLINICIAN
                )
        )).isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void createReportThrowsWhenDuplicateSessionExists() {
        UUID sessionId = UUID.randomUUID();
        when(reportRepository.findByAssessmentSessionId(sessionId)).thenReturn(Optional.of(new ClinicalReport()));

        assertThatThrownBy(() -> reportService.createReport(
                new CreateReportRequest(UUID.randomUUID(), UUID.randomUUID(), sessionId, "{}", null)
        )).isInstanceOf(DuplicateResourceException.class);
    }

    @Test
    void signReportRequiresActiveParentalConsent() {
        UUID reportId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        UUID examineeId = UUID.randomUUID();

        ClinicalReport report = new ClinicalReport(orgId, examineeId, UUID.randomUUID(), "{}", ReportStatus.CLINICIAN_REVIEW);
        report.setId(reportId);

        when(reportRepository.findById(reportId)).thenReturn(Optional.of(report));
        when(consentRepository.existsByExamineeIdAndAcceptedTrueAndRevokedAtIsNull(examineeId)).thenReturn(false);

        assertThatThrownBy(() -> reportService.signReport(reportId, new SignReportRequest("Clinician notes", "Narrative")))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("Active parental consent is required");
    }

    @Test
    void signReportSucceedsAndSetsSignedByClinician() {
        UUID reportId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        UUID examineeId = UUID.randomUUID();
        UUID clinicianId = UUID.randomUUID();

        ClinicalReport report = new ClinicalReport(orgId, examineeId, UUID.randomUUID(), "{}", ReportStatus.CLINICIAN_REVIEW);
        report.setId(reportId);

        when(tenantAccessGuard.getCurrentUserId()).thenReturn(clinicianId);
        when(reportRepository.findById(reportId)).thenReturn(Optional.of(report));
        when(consentRepository.existsByExamineeIdAndAcceptedTrueAndRevokedAtIsNull(examineeId)).thenReturn(true);
        when(reportRepository.saveAndFlush(any(ClinicalReport.class))).thenAnswer(inv -> inv.getArgument(0));

        ClinicalReportResponse response = reportService.signReport(reportId, new SignReportRequest("Clinician notes", "Narrative"));

        assertThat(response.status()).isEqualTo(ReportStatus.SIGNED_BY_CLINICIAN);
        assertThat(response.signedByUserId()).isEqualTo(clinicianId);
        assertThat(response.clinicianNotes()).isEqualTo("Clinician notes");
        assertThat(response.signedAt()).isNotNull();
    }

    @Test
    void getReportForParentEnforcesParentOwnership() {
        UUID reportId = UUID.randomUUID();
        UUID currentUserId = UUID.randomUUID();
        UUID actualParentId = UUID.randomUUID();

        ClinicalReport report = new ClinicalReport(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), "{}", ReportStatus.SIGNED_BY_CLINICIAN);
        ExamineeProfile examinee = new ExamineeProfile(report.getOrgId(), actualParentId, "2015-05", "4th");

        when(tenantAccessGuard.getCurrentUserId()).thenReturn(currentUserId);
        when(reportRepository.findById(reportId)).thenReturn(Optional.of(report));
        when(examineeRepository.findById(report.getExamineeId())).thenReturn(Optional.of(examinee));

        assertThatThrownBy(() -> reportService.getReportForParent(reportId))
                .isInstanceOf(TenantAccessDeniedException.class)
                .hasMessageContaining("not the registered parent");
    }

    @Test
    void getReportForParentBlocksUnsignedReport() {
        UUID reportId = UUID.randomUUID();
        UUID parentId = UUID.randomUUID();

        ClinicalReport report = new ClinicalReport(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), "{}", ReportStatus.DRAFT_REVIEW_REQUIRED);
        ExamineeProfile examinee = new ExamineeProfile(report.getOrgId(), parentId, "2015-05", "4th");

        when(tenantAccessGuard.getCurrentUserId()).thenReturn(parentId);
        when(reportRepository.findById(reportId)).thenReturn(Optional.of(report));
        when(examineeRepository.findById(report.getExamineeId())).thenReturn(Optional.of(examinee));
        when(consentRepository.existsByExamineeIdAndAcceptedTrueAndRevokedAtIsNull(examinee.getId())).thenReturn(true);

        assertThatThrownBy(() -> reportService.getReportForParent(reportId))
                .isInstanceOf(ReportNotSignedException.class)
                .hasMessageContaining("not yet signed");
    }

    @Test
    void getReportForParentBlocksMissingConsent() {
        UUID reportId = UUID.randomUUID();
        UUID parentId = UUID.randomUUID();

        ClinicalReport report = new ClinicalReport(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), "{}", ReportStatus.SIGNED_BY_CLINICIAN);
        ExamineeProfile examinee = new ExamineeProfile(report.getOrgId(), parentId, "2015-05", "4th");

        when(tenantAccessGuard.getCurrentUserId()).thenReturn(parentId);
        when(reportRepository.findById(reportId)).thenReturn(Optional.of(report));
        when(examineeRepository.findById(report.getExamineeId())).thenReturn(Optional.of(examinee));
        when(consentRepository.existsByExamineeIdAndAcceptedTrueAndRevokedAtIsNull(examinee.getId())).thenReturn(false);

        assertThatThrownBy(() -> reportService.getReportForParent(reportId))
                .isInstanceOf(ReportAccessDeniedException.class)
                .hasMessageContaining("consent");
    }

    @Test
    void getReportForParentReturnsFinalizedReport() {
        UUID reportId = UUID.randomUUID();
        UUID parentId = UUID.randomUUID();

        ClinicalReport report = new ClinicalReport(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), "{}", ReportStatus.SIGNED_BY_CLINICIAN);
        report.setId(reportId);
        report.setSignedAt(Instant.now());
        report.setEditedNarrative("Clinical summary for parents");

        ExamineeProfile examinee = new ExamineeProfile(report.getOrgId(), parentId, "2015-05", "4th");
        examinee.setId(report.getExamineeId());

        when(tenantAccessGuard.getCurrentUserId()).thenReturn(parentId);
        when(reportRepository.findById(reportId)).thenReturn(Optional.of(report));
        when(examineeRepository.findById(report.getExamineeId())).thenReturn(Optional.of(examinee));
        when(consentRepository.existsByExamineeIdAndAcceptedTrueAndRevokedAtIsNull(examinee.getId())).thenReturn(true);

        ParentReportResponse response = reportService.getReportForParent(reportId);

        assertThat(response.id()).isEqualTo(reportId);
        assertThat(response.narrative()).isEqualTo("Clinical summary for parents");
    }

    @Test
    void exportReportsFormatsCsvCorrectly() {
        UUID userId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        OrganizationMember member = new OrganizationMember(orgId, userId, MemberRole.CLINICIAN);

        ClinicalReport r = new ClinicalReport(orgId, UUID.randomUUID(), UUID.randomUUID(), "{}", ReportStatus.SIGNED_BY_CLINICIAN);
        r.setId(UUID.randomUUID());

        when(tenantAccessGuard.getCurrentUserId()).thenReturn(userId);
        when(memberRepository.findByAuthUserIdAndActiveTrue(userId)).thenReturn(List.of(member));
        when(reportRepository.findByOrgIdIn(List.of(orgId))).thenReturn(List.of(r));

        String csv = reportService.exportReports("csv");

        assertThat(csv).contains("id,orgId,examineeId,assessmentSessionId,status,signedAt");
        assertThat(csv).contains(r.getId().toString());
        verify(reportRepository, never()).findAll();
    }

    @Test
    void exportReportsWithoutMembershipReturnsNoRows() {
        UUID userId = UUID.randomUUID();
        when(tenantAccessGuard.getCurrentUserId()).thenReturn(userId);
        when(memberRepository.findByAuthUserIdAndActiveTrue(userId)).thenReturn(List.of());

        assertThat(reportService.exportReports("json")).isEqualTo("[]");
        assertThat(reportService.exportReports("csv")).isEqualTo(
                "id,orgId,examineeId,assessmentSessionId,status,signedAt\n");
        verify(reportRepository, never()).findAll();
        verify(reportRepository, never()).findByOrgIdIn(any());
    }
}
