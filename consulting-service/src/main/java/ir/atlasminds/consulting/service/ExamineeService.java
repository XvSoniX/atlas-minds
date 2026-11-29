package ir.atlasminds.consulting.service;

import ir.atlasminds.consulting.domain.entity.ExamineeProfile;
import ir.atlasminds.consulting.domain.entity.FamilyContext;
import ir.atlasminds.consulting.domain.entity.ParentalConsent;
import ir.atlasminds.consulting.domain.entity.SessionQualityRecord;
import ir.atlasminds.consulting.dto.ConsentRequest;
import ir.atlasminds.consulting.dto.ConsentResponse;
import ir.atlasminds.consulting.dto.CreateExamineeRequest;
import ir.atlasminds.consulting.dto.ExamineeResponse;
import ir.atlasminds.consulting.dto.FamilyContextRequest;
import ir.atlasminds.consulting.dto.FamilyContextResponse;
import ir.atlasminds.consulting.dto.OrganizationMemberResponse;
import ir.atlasminds.consulting.dto.SessionQualityRequest;
import ir.atlasminds.consulting.dto.SessionQualityResponse;
import ir.atlasminds.consulting.dto.StudentExamineeResponse;
import ir.atlasminds.consulting.exception.DuplicateResourceException;
import ir.atlasminds.consulting.exception.ResourceNotFoundException;
import ir.atlasminds.consulting.repository.ExamineeProfileRepository;
import ir.atlasminds.consulting.repository.FamilyContextRepository;
import ir.atlasminds.consulting.repository.OrganizationMemberRepository;
import ir.atlasminds.consulting.repository.ParentalConsentRepository;
import ir.atlasminds.consulting.repository.SessionQualityRecordRepository;
import ir.atlasminds.consulting.security.TenantAccessGuard;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ExamineeService {

    private final ExamineeProfileRepository examineeRepository;
    private final ParentalConsentRepository consentRepository;
    private final FamilyContextRepository familyContextRepository;
    private final SessionQualityRecordRepository qualityRepository;
    private final OrganizationMemberRepository memberRepository;
    private final TenantAccessGuard tenantAccessGuard;

    @Transactional
    public ExamineeResponse createExaminee(UUID orgId, CreateExamineeRequest request) {
        tenantAccessGuard.requireActiveMember(orgId);

        if (request.studentAuthUserId() != null
                && examineeRepository.existsByStudentAuthUserId(request.studentAuthUserId())) {
            throw new DuplicateResourceException("An examinee is already linked to this student");
        }

        ExamineeProfile profile = new ExamineeProfile(
                orgId,
                request.parentAuthUserId(),
                request.birthYearMonth().strip(),
                request.gradeLevel().strip()
        );
        profile.setStudentAuthUserId(request.studentAuthUserId());
        ExamineeProfile saved = examineeRepository.saveAndFlush(profile);
        return ExamineeResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<OrganizationMemberResponse> listMyMemberships() {
        UUID currentUserId = tenantAccessGuard.getCurrentUserId();
        return memberRepository.findByAuthUserIdAndActiveTrue(currentUserId).stream()
                .map(OrganizationMemberResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public StudentExamineeResponse getMyExaminee() {
        UUID currentUserId = tenantAccessGuard.getCurrentUserId();
        ExamineeProfile profile = examineeRepository.findByStudentAuthUserId(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("No examinee profile is linked to this student"));
        boolean activeConsent = consentRepository.existsByExamineeIdAndAcceptedTrueAndRevokedAtIsNull(profile.getId());
        return StudentExamineeResponse.from(profile, activeConsent);
    }

    @Transactional(readOnly = true)
    public List<ExamineeResponse> listExaminees(UUID orgId) {
        tenantAccessGuard.requireActiveMember(orgId);
        return examineeRepository.findByOrgId(orgId).stream()
                .map(ExamineeResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public ExamineeResponse getExaminee(UUID id) {
        ExamineeProfile profile = examineeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Examinee profile not found with id " + id));

        UUID currentUserId = tenantAccessGuard.getCurrentUserId();
        boolean isParent = profile.getParentAuthUserId().equals(currentUserId);
        boolean isOrgMember = memberRepository.existsByOrgIdAndAuthUserIdAndActiveTrue(profile.getOrgId(), currentUserId);

        if (!isParent && !isOrgMember) {
            tenantAccessGuard.requireActiveMember(profile.getOrgId());
        }

        return ExamineeResponse.from(profile);
    }

    @Transactional
    public ConsentResponse recordConsent(UUID examineeId, ConsentRequest request) {
        ExamineeProfile profile = examineeRepository.findById(examineeId)
                .orElseThrow(() -> new ResourceNotFoundException("Examinee profile not found with id " + examineeId));

        UUID currentUserId = tenantAccessGuard.getCurrentUserId();

        if (Boolean.TRUE.equals(request.revoke())) {
            ParentalConsent activeConsent = consentRepository.findFirstByExamineeIdAndAcceptedTrueAndRevokedAtIsNullOrderByCreatedAtDesc(examineeId)
                    .orElseThrow(() -> new ResourceNotFoundException("No active consent found to revoke"));
            activeConsent.revoke();
            return ConsentResponse.from(consentRepository.saveAndFlush(activeConsent));
        }

        ParentalConsent consent = new ParentalConsent(
                profile.getOrgId(),
                examineeId,
                currentUserId,
                request.consentVersion().strip(),
                request.accepted(),
                request.clientIp()
        );
        ParentalConsent saved = consentRepository.saveAndFlush(consent);
        return ConsentResponse.from(saved);
    }

    @Transactional
    public FamilyContextResponse saveFamilyContext(UUID sessionId, FamilyContextRequest request) {
        ExamineeProfile profile = examineeRepository.findById(request.examineeId())
                .orElseThrow(() -> new ResourceNotFoundException("Examinee profile not found with id " + request.examineeId()));

        int version = (request.versionNo() != null && request.versionNo() > 0) ? request.versionNo() : 1;
        ReportPayloadGuard.rejectIdentityFields(request.answersJson());

        FamilyContext context = new FamilyContext(
                profile.getId(),
                sessionId,
                request.formVersion().strip(),
                version,
                request.answersJson()
        );
        FamilyContext saved = familyContextRepository.saveAndFlush(context);
        return FamilyContextResponse.from(saved);
    }

    @Transactional
    public SessionQualityResponse recordSessionQuality(UUID sessionId, SessionQualityRequest request) {
        UUID currentUserId = tenantAccessGuard.getCurrentUserId();

        if (qualityRepository.findByAssessmentSessionId(sessionId).isPresent()) {
            throw new DuplicateResourceException("Quality record already exists for session " + sessionId);
        }

        SessionQualityRecord record = new SessionQualityRecord(
                sessionId,
                request.examineeId(),
                request.selfReportJson(),
                request.observerEventsJson(),
                request.disposition(),
                request.reasonCodesJson(),
                currentUserId
        );
        SessionQualityRecord saved = qualityRepository.saveAndFlush(record);
        return SessionQualityResponse.from(saved);
    }
}
