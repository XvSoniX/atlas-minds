package ir.atlasminds.monolith.modules.consulting.application.service;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.ExamineeProfile;
import ir.atlasminds.monolith.modules.consulting.persistence.entity.FamilyContext;
import ir.atlasminds.monolith.modules.consulting.persistence.entity.ParentalConsent;
import ir.atlasminds.monolith.modules.consulting.persistence.entity.SessionQualityRecord;
import ir.atlasminds.monolith.modules.consulting.domain.enums.QualityDisposition;
import ir.atlasminds.monolith.modules.consulting.application.dto.ConsentRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.ConsentResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.CreateExamineeRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.ExamineeResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.FamilyContextRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.FamilyContextResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.SessionQualityRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.SessionQualityResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.StudentExamineeResponse;
import ir.atlasminds.monolith.modules.consulting.application.exception.DuplicateResourceException;
import ir.atlasminds.monolith.modules.consulting.application.exception.ResourceNotFoundException;
import ir.atlasminds.monolith.modules.consulting.application.exception.BusinessRuleException;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.ExamineeProfileRepository;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.FamilyContextRepository;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.OrganizationMemberRepository;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.ParentalConsentRepository;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.SessionQualityRecordRepository;
import ir.atlasminds.monolith.modules.consulting.application.security.TenantAccessGuard;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ExamineeServiceTest {

    @Mock
    private ExamineeProfileRepository examineeRepository;
    @Mock
    private ParentalConsentRepository consentRepository;
    @Mock
    private FamilyContextRepository familyContextRepository;
    @Mock
    private SessionQualityRecordRepository qualityRepository;
    @Mock
    private OrganizationMemberRepository memberRepository;
    @Mock
    private TenantAccessGuard tenantAccessGuard;

    private ExamineeService examineeService;

    @BeforeEach
    void setUp() {
        examineeService = new ExamineeService(
                examineeRepository, consentRepository, familyContextRepository,
                qualityRepository, memberRepository, tenantAccessGuard
        );
    }

    @Test
    void createExamineeGeneratesPseudonymId() {
        UUID orgId = UUID.randomUUID();
        UUID parentId = UUID.randomUUID();

        when(examineeRepository.saveAndFlush(any(ExamineeProfile.class))).thenAnswer(inv -> {
            ExamineeProfile p = inv.getArgument(0);
            p.setId(UUID.randomUUID());
            return p;
        });

        ExamineeResponse response = examineeService.createExaminee(
                orgId,
                new CreateExamineeRequest(parentId, "2015-05", "4th", null)
        );

        assertThat(response.pseudonymId()).isNotNull();
        assertThat(response.birthYearMonth()).isEqualTo("2015-05");
        assertThat(response.gradeLevel()).isEqualTo("4th");
        verify(tenantAccessGuard).requireActiveMember(orgId);
    }

    @Test
    void recordConsentSavesActiveConsent() {
        UUID examineeId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        UUID parentId = UUID.randomUUID();
        ExamineeProfile profile = new ExamineeProfile(orgId, parentId, "2015-05", "4th");

        when(examineeRepository.findById(examineeId)).thenReturn(Optional.of(profile));
        when(tenantAccessGuard.getCurrentUserId()).thenReturn(parentId);
        when(consentRepository.saveAndFlush(any(ParentalConsent.class))).thenAnswer(inv -> {
            ParentalConsent c = inv.getArgument(0);
            c.setId(UUID.randomUUID());
            return c;
        });

        ConsentResponse response = examineeService.recordConsent(
                examineeId,
                new ConsentRequest(true, "v1.0", "127.0.0.1", false)
        );

        assertThat(response.accepted()).isTrue();
        assertThat(response.consentVersion()).isEqualTo("v1.0");
    }

    @Test
    void saveFamilyContextPersistsAnswersSnapshot() {
        UUID sessionId = UUID.randomUUID();
        UUID examineeId = UUID.randomUUID();
        ExamineeProfile profile = new ExamineeProfile(UUID.randomUUID(), UUID.randomUUID(), "2015-05", "4th");
        profile.setId(examineeId);

        when(examineeRepository.findById(examineeId)).thenReturn(Optional.of(profile));
        when(familyContextRepository.saveAndFlush(any(FamilyContext.class))).thenAnswer(inv -> {
            FamilyContext f = inv.getArgument(0);
            f.setId(UUID.randomUUID());
            return f;
        });

        FamilyContextResponse response = examineeService.saveFamilyContext(
                sessionId,
                new FamilyContextRequest(examineeId, "v1", 1, "{\"P01\": \"YES\", \"P02\": \"UNKNOWN\"}")
        );

        assertThat(response.assessmentSessionId()).isEqualTo(sessionId);
        assertThat(response.answersJson()).contains("UNKNOWN");
    }

    @Test
    void createExamineeStoresStudentAuthUserId() {
        UUID orgId = UUID.randomUUID();
        UUID parentId = UUID.randomUUID();
        UUID studentId = UUID.randomUUID();

        when(examineeRepository.existsByStudentAuthUserId(studentId)).thenReturn(false);
        when(examineeRepository.saveAndFlush(any(ExamineeProfile.class))).thenAnswer(inv -> inv.getArgument(0));

        ExamineeResponse response = examineeService.createExaminee(
                orgId,
                new CreateExamineeRequest(parentId, "2015-05", "4th", studentId)
        );

        assertThat(response.studentAuthUserId()).isEqualTo(studentId);
    }

    @Test
    void createExamineeRejectsDuplicateStudent() {
        UUID studentId = UUID.randomUUID();
        when(examineeRepository.existsByStudentAuthUserId(studentId)).thenReturn(true);

        assertThatThrownBy(() -> examineeService.createExaminee(
                UUID.randomUUID(),
                new CreateExamineeRequest(UUID.randomUUID(), "2015-05", "4th", studentId)
        )).isInstanceOf(DuplicateResourceException.class);
    }

    @Test
    void getMyExamineeReportsActiveConsent() {
        UUID studentId = UUID.randomUUID();
        ExamineeProfile profile = new ExamineeProfile(UUID.randomUUID(), UUID.randomUUID(), "2015-05", "4th");
        profile.setId(UUID.randomUUID());
        profile.setStudentAuthUserId(studentId);

        when(tenantAccessGuard.getCurrentUserId()).thenReturn(studentId);
        when(examineeRepository.findByStudentAuthUserId(studentId)).thenReturn(Optional.of(profile));
        when(consentRepository.existsByExamineeIdAndAcceptedTrueAndRevokedAtIsNull(profile.getId())).thenReturn(true);

        StudentExamineeResponse response = examineeService.getMyExaminee();

        assertThat(response.activeConsent()).isTrue();
        assertThat(response.pseudonymId()).isEqualTo(profile.getPseudonymId());
    }

    @Test
    void getMyExamineeMissingLinkIsNotFound() {
        UUID studentId = UUID.randomUUID();
        when(tenantAccessGuard.getCurrentUserId()).thenReturn(studentId);
        when(examineeRepository.findByStudentAuthUserId(studentId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> examineeService.getMyExaminee())
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void saveFamilyContextRejectsNameSchoolAndDiagnosis() {
        UUID examineeId = UUID.randomUUID();
        ExamineeProfile profile = new ExamineeProfile(UUID.randomUUID(), UUID.randomUUID(), "2015-05", "4th");
        profile.setId(examineeId);
        when(examineeRepository.findById(examineeId)).thenReturn(Optional.of(profile));

        assertThatThrownBy(() -> examineeService.saveFamilyContext(
                UUID.randomUUID(),
                new FamilyContextRequest(examineeId, "v1", 1, "{\"school\":\"نام مدرسه\",\"diagnosis\":\"x\"}")
        )).isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void recordSessionQualityPreventsDuplicateSessionRecord() {
        UUID sessionId = UUID.randomUUID();
        when(qualityRepository.findByAssessmentSessionId(sessionId)).thenReturn(Optional.of(new SessionQualityRecord()));

        assertThatThrownBy(() -> examineeService.recordSessionQuality(
                sessionId,
                new SessionQualityRequest(UUID.randomUUID(), null, null, QualityDisposition.INTERPRETABLE, null)
        )).isInstanceOf(DuplicateResourceException.class);
    }
}
