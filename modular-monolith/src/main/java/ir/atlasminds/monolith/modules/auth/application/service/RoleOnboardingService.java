package ir.atlasminds.monolith.modules.auth.application.service;

import ir.atlasminds.monolith.modules.auth.domain.enums.BusinessRole;
import ir.atlasminds.monolith.modules.auth.domain.enums.IdentifierTypeEnum;
import ir.atlasminds.monolith.modules.auth.domain.enums.RoleRequestStatus;
import ir.atlasminds.monolith.modules.auth.persistence.entity.CredentialEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.MobileOtpEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.RoleApplicationEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.UserRoleEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.CredentialRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.MobileOtpRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleApplicationRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.UserRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.UserRoleRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.CounselorInvitationRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.ClinicCounselorInvitationRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.OrganizationApplicationRepository;
import ir.atlasminds.monolith.modules.auth.persistence.entity.CounselorInvitationEntity;
import ir.atlasminds.monolith.platform.BusinessOrganizationProvisioning;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.multipart.MultipartFile;

@Service
public class RoleOnboardingService {
    public record Draft(String firstName, String lastName, String nationalId, String mobile, String organizationName) {}
    public record View(UUID id, UUID userId, BusinessRole role, RoleRequestStatus status, String firstName, String lastName,
                       String nationalId, String mobile, boolean mobileVerified, String organizationName,
                       boolean hasDocument, String reviewNote, Instant updatedAt) {}
    public record Document(String contentType, byte[] data) {}
    public record Invitation(String firstName, String lastName, String mobile) {}

    private final RoleApplicationRepository applications;
    private final MobileOtpRepository challenges;
    private final UserRepository users;
    private final RoleRepository roles;
    private final UserRoleRepository userRoles;
    private final PasswordEncoder encoder;
    private final OtpSender sender;
    private final CounselorInvitationRepository invitations;
    private final ClinicCounselorInvitationRepository clinicInvitations;
    private final OrganizationApplicationRepository organizations;
    private final BusinessOrganizationProvisioning provisioner;
    private final boolean developmentOtp;
    private final String developmentCode;
    private final org.springframework.core.env.Environment environment;
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private CredentialRepository credentials;

    public RoleOnboardingService(RoleApplicationRepository applications, MobileOtpRepository challenges,
            UserRepository users, RoleRepository roles, UserRoleRepository userRoles, PasswordEncoder encoder,
            OtpSender sender, CounselorInvitationRepository invitations, ClinicCounselorInvitationRepository clinicInvitations,
            OrganizationApplicationRepository organizations, BusinessOrganizationProvisioning provisioner, @Value("${atlasminds.auth.otp.development-enabled:false}") boolean developmentOtp,
            @Value("${atlasminds.auth.otp.development-code:12345}") String developmentCode,
            org.springframework.core.env.Environment environment) {
        this.applications = applications;
        this.challenges = challenges;
        this.users = users;
        this.roles = roles;
        this.userRoles = userRoles;
        this.encoder = encoder;
        this.sender = sender;
        this.invitations = invitations;
        this.clinicInvitations = clinicInvitations;
        this.organizations = organizations;
        this.provisioner = provisioner;
        this.developmentOtp = developmentOtp;
        this.developmentCode = developmentCode;
        this.environment = environment;
    }

    @Transactional(readOnly = true)
    public List<View> mine(UUID userId) {
        return applications.findByUserIdOrderByCreatedAtAsc(userId).stream().map(this::view).toList();
    }

    @Transactional(readOnly = true)
    public String registeredMobile(UUID userId) {
        if (credentials == null) return null;
        return credentials.findByUser_Id(userId).stream()
                .filter(c -> c.getIdentifierType() == IdentifierTypeEnum.USERNAME)
                .map(CredentialEntity::getIdentifier)
                .filter(id -> id != null && id.matches("09[0-9]{9}"))
                .findFirst()
                .orElse(null);
    }

    @Transactional
    public View saveDraft(UUID userId, BusinessRole role, Draft draft) {
        if (!users.existsById(userId)) throw error(HttpStatus.UNAUTHORIZED, "Account not found");
        RoleApplicationEntity application = applications.findByUserIdAndRequestedRole(userId, role).orElseGet(() -> {
            RoleApplicationEntity created = new RoleApplicationEntity();
            created.setId(UUID.randomUUID());
            created.setUserId(userId);
            created.setRequestedRole(role);
            created.setStatus(RoleRequestStatus.DRAFT);
            created.setCreatedAt(Instant.now());
            return created;
        });
        if (application.getStatus() == RoleRequestStatus.PENDING || application.getStatus() == RoleRequestStatus.APPROVED)
            throw error(HttpStatus.CONFLICT, "This application cannot be edited");
        String mobile = clean(draft.mobile(), 11);
        if (mobile == null) {
            mobile = registeredMobile(userId);
        }
        final String resolvedMobile = mobile;
        boolean alreadyVerified = resolvedMobile != null && credentials != null && credentials.findByUser_Id(userId).stream()
                .anyMatch(c -> c.getIdentifierType() == IdentifierTypeEnum.USERNAME
                        && resolvedMobile.equals(c.getIdentifier())
                        && Boolean.TRUE.equals(c.getVerified()));
        if (!java.util.Objects.equals(mobile, application.getMobile())) {
            application.setMobileVerified(alreadyVerified);
            challenges.deleteById(application.getId());
        } else if (alreadyVerified) {
            application.setMobileVerified(true);
        }
        application.setFirstName(clean(draft.firstName(), 100));
        application.setLastName(clean(draft.lastName(), 100));
        application.setNationalId(clean(draft.nationalId(), 10));
        application.setMobile(mobile);
        application.setOrganizationName(clean(draft.organizationName(), 255));
        application.setStatus(RoleRequestStatus.DRAFT);
        application.setUpdatedAt(Instant.now());
        return view(applications.save(application));
    }

    @Transactional
    public void document(UUID userId, UUID id, MultipartFile file) {
        RoleApplicationEntity application = ownedLocked(userId, id);
        editable(application);
        if (application.getRequestedRole() != BusinessRole.SCHOOL_MANAGER && application.getRequestedRole() != BusinessRole.CLINIC_MANAGER)
            throw error(HttpStatus.BAD_REQUEST, "Document is not applicable to this role");
        if (file.isEmpty() || file.getSize() > 5 * 1024 * 1024)
            throw error(HttpStatus.BAD_REQUEST, "Document must be between 1 byte and 5 MB");
        try {
            byte[] data = file.getBytes();
            String type = documentType(data);
            application.setDocumentData(data);
            application.setDocumentContentType(type);
            application.setDocumentName("identity-document");
            application.setUpdatedAt(Instant.now());
        } catch (java.io.IOException exception) {
            throw error(HttpStatus.BAD_REQUEST, "Cannot read document");
        }
    }

    @Transactional
    public void sendOtp(UUID userId, UUID id) {
        RoleApplicationEntity application = ownedLocked(userId, id);
        editable(application);
        if (application.getMobile() == null || !application.getMobile().matches("09[0-9]{9}"))
            throw error(HttpStatus.BAD_REQUEST, "A valid Iranian mobile number is required");
        Instant now = Instant.now();
        MobileOtpEntity challenge = challenges.findById(id).orElseGet(MobileOtpEntity::new);
        if (challenge.getIssuedAt() != null && challenge.getIssuedAt().plusSeconds(60).isAfter(now))
            throw error(HttpStatus.TOO_MANY_REQUESTS, "Please wait before requesting another code");
        if (developmentOtp && !developmentCode.matches("[0-9]{5,8}"))
            throw error(HttpStatus.SERVICE_UNAVAILABLE, "SMS delivery is not configured");
        String code = developmentOtp ? developmentCode : String.format(java.util.Locale.ROOT, "%06d", new java.security.SecureRandom().nextInt(1_000_000));
        sender.send(application.getMobile(), code);
        challenge.setApplicationId(id);
        challenge.setMobile(application.getMobile());
        challenge.setCodeHash(encoder.encode(code));
        challenge.setIssuedAt(now);
        challenge.setExpiresAt(now.plusSeconds(300));
        challenge.setAttempts(0);
        challenges.save(challenge);
    }

    @Transactional(noRollbackFor = ResponseStatusException.class)
    public void verifyOtp(UUID userId, UUID id, String code) {
        RoleApplicationEntity application = ownedLocked(userId, id);
        editable(application);
        MobileOtpEntity challenge = challenges.findById(id).orElseThrow(() -> error(HttpStatus.BAD_REQUEST, "No active code"));
        if (challenge.getAttempts() >= 5 || challenge.getExpiresAt().isBefore(Instant.now())
                || !challenge.getMobile().equals(application.getMobile()))
            throw error(HttpStatus.BAD_REQUEST, "Code expired or invalid");
        challenge.setAttempts(challenge.getAttempts() + 1);
        if (code == null || !encoder.matches(code, challenge.getCodeHash()))
            throw error(HttpStatus.BAD_REQUEST, "Code expired or invalid");
        application.setMobileVerified(true);
        application.setUpdatedAt(Instant.now());
        challenges.delete(challenge);
    }

    @Transactional
    public View submit(UUID userId, UUID id) {
        RoleApplicationEntity application = ownedLocked(userId, id);
        editable(application);
        if (blank(application.getFirstName()) || blank(application.getLastName()))
            throw error(HttpStatus.BAD_REQUEST, "First and last name are required");
        if (!validNationalId(application.getNationalId()))
            throw error(HttpStatus.BAD_REQUEST, "Invalid national ID");
        if (!application.isMobileVerified())
            throw error(HttpStatus.BAD_REQUEST, "Mobile verification is required");
        if (application.getRequestedRole() == BusinessRole.SCHOOL_MANAGER || application.getRequestedRole() == BusinessRole.CLINIC_MANAGER) {
            if (blank(application.getOrganizationName()))
                throw error(HttpStatus.BAD_REQUEST, "Organization name is required");
            if (application.getDocumentData() == null)
                throw error(HttpStatus.BAD_REQUEST, "Identity document is required");
        }
        if (application.getRequestedRole() == BusinessRole.COUNSELOR) {
            throw error(HttpStatus.CONFLICT, "Counselor must select a clinic");
        }
        if (application.getRequestedRole() == BusinessRole.PARENT) {
            var user = users.findById(userId).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Account not found"));
            var role = roles.findByName(BusinessRole.PARENT.authority()).orElseThrow(() -> error(HttpStatus.SERVICE_UNAVAILABLE, "Role migration is required"));
            var key = new ir.atlasminds.monolith.modules.auth.persistence.entity.UserRoleId(userId, role.getId());
            if (!userRoles.existsById(key)) userRoles.save(UserRoleEntity.create(user, role, Instant.now()));
            application.setStatus(RoleRequestStatus.APPROVED);
        } else {
            application.setStatus(RoleRequestStatus.PENDING);
        }
        application.setReviewNote(null);
        application.setUpdatedAt(Instant.now());
        return view(application);
    }

    @Transactional(readOnly = true)
    public List<View> pending() {
        return applications.findByStatusOrderByUpdatedAtAsc(RoleRequestStatus.PENDING).stream().filter(application -> application.getRequestedRole() != BusinessRole.COUNSELOR).map(this::view).toList();
    }

    @Transactional(readOnly = true)
    public List<View> all() {
        return applications.findAll().stream().map(this::view).toList();
    }

    @Transactional
    public View requestCounselorClinic(UUID userId, UUID applicationId) {
        RoleApplicationEntity application = ownedLocked(userId, applicationId);
        if (application.getRequestedRole() != BusinessRole.COUNSELOR) throw error(HttpStatus.BAD_REQUEST, "Counselor role required");
        if (application.getStatus() != RoleRequestStatus.APPROVED) editable(application);
        if (blank(application.getFirstName()) || blank(application.getLastName())) throw error(HttpStatus.BAD_REQUEST, "First and last name are required");
        if (!validNationalId(application.getNationalId())) throw error(HttpStatus.BAD_REQUEST, "Invalid national ID");
        if (!application.isMobileVerified()) throw error(HttpStatus.BAD_REQUEST, "Mobile verification is required");
        if (application.getStatus() != RoleRequestStatus.APPROVED) application.setStatus(RoleRequestStatus.PENDING);
        application.setReviewNote(null);
        application.setUpdatedAt(Instant.now());
        return view(application);
    }

    @Transactional
    public void decideCounselorClinic(UUID userId, UUID reviewerId, boolean approve, String note) {
        RoleApplicationEntity application = applications.findByUserIdAndRequestedRole(userId, BusinessRole.COUNSELOR)
                .flatMap(value -> applications.findLocked(value.getId()))
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Application not found"));
        if (application.getStatus() != RoleRequestStatus.PENDING && application.getStatus() != RoleRequestStatus.APPROVED)
            throw error(HttpStatus.CONFLICT, "Application is not pending");
        if (approve && application.getStatus() != RoleRequestStatus.APPROVED) {
            var user = users.findById(userId).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Account not found"));
            var role = roles.findByName(BusinessRole.COUNSELOR.authority()).orElseThrow(() -> error(HttpStatus.SERVICE_UNAVAILABLE, "Role migration is required"));
            var key = new ir.atlasminds.monolith.modules.auth.persistence.entity.UserRoleId(userId, role.getId());
            if (!userRoles.existsById(key)) userRoles.save(UserRoleEntity.create(user, role, Instant.now()));
            application.setStatus(RoleRequestStatus.APPROVED);
        } else if (!approve && application.getStatus() != RoleRequestStatus.APPROVED) {
            application.setStatus(RoleRequestStatus.REJECTED);
        }
        application.setReviewNote(clean(note, 1000));
        application.setReviewerId(reviewerId);
        application.setUpdatedAt(Instant.now());
    }

    @Transactional(readOnly = true)
    public Document reviewDocument(UUID id) {
        RoleApplicationEntity application = applications.findById(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Application not found"));
        if (application.getDocumentData() == null) throw error(HttpStatus.NOT_FOUND, "Document not found");
        return new Document(application.getDocumentContentType(), application.getDocumentData());
    }

    @Transactional
    public View review(UUID reviewerId, UUID id, RoleRequestStatus decision, String note) {
        RoleApplicationEntity application = applications.findLocked(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Application not found"));
        if (decision != RoleRequestStatus.APPROVED && decision != RoleRequestStatus.REJECTED && decision != RoleRequestStatus.CHANGES_REQUESTED)
            throw error(HttpStatus.BAD_REQUEST, "Invalid decision");
        if (decision != RoleRequestStatus.APPROVED && blank(note)) throw error(HttpStatus.BAD_REQUEST, "Review reason is required");
        var role = roles.findByName(application.getRequestedRole().authority()).orElseThrow(() -> error(HttpStatus.SERVICE_UNAVAILABLE, "Role migration is required"));
        var key = new ir.atlasminds.monolith.modules.auth.persistence.entity.UserRoleId(application.getUserId(), role.getId());
        if (decision == RoleRequestStatus.APPROVED) {
            if (application.getRequestedRole() == BusinessRole.COUNSELOR) {
                CounselorInvitationEntity invitation = requireInvitation(application);
                if (invitation != null) invitation.setClaimedBy(application.getUserId());
            }
            var user = users.findById(application.getUserId()).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Account not found"));
            if (!userRoles.existsById(key)) userRoles.save(UserRoleEntity.create(user, role, Instant.now()));
        } else {
            if (userRoles.existsById(key)) userRoles.deleteById(key);
        }
        application.setStatus(decision);
        application.setReviewNote(clean(note, 1000));
        application.setReviewerId(reviewerId);
        application.setUpdatedAt(Instant.now());
        return view(application);
    }

    @Transactional
    public View adminUpdate(UUID id, Draft draft) {
        RoleApplicationEntity application = applications.findLocked(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Application not found"));
        application.setFirstName(clean(draft.firstName(), 100));
        application.setLastName(clean(draft.lastName(), 100));
        application.setNationalId(clean(draft.nationalId(), 10));
        application.setMobile(clean(draft.mobile(), 11));
        application.setOrganizationName(clean(draft.organizationName(), 255));
        application.setUpdatedAt(Instant.now());
        return view(application);
    }

    @Transactional
    public void adminDelete(UUID id) {
        RoleApplicationEntity application = applications.findLocked(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Application not found"));
        var role = roles.findByName(application.getRequestedRole().authority()).orElse(null);
        if (role != null) {
            var key = new ir.atlasminds.monolith.modules.auth.persistence.entity.UserRoleId(application.getUserId(), role.getId());
            if (userRoles.existsById(key)) userRoles.deleteById(key);
        }
        challenges.deleteById(application.getId());
        applications.delete(application);
    }

    private RoleApplicationEntity ownedLocked(UUID userId, UUID id) {
        RoleApplicationEntity application = applications.findLocked(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Application not found"));
        if (!application.getUserId().equals(userId)) throw error(HttpStatus.NOT_FOUND, "Application not found");
        return application;
    }

    @Transactional
    public void inviteCounselor(UUID adminId, Invitation input) {
        String firstName = clean(input.firstName(), 100);
        String lastName = clean(input.lastName(), 100);
        String mobile = clean(input.mobile(), 11);
        if (blank(firstName) || blank(lastName) || mobile == null || !mobile.matches("09[0-9]{9}"))
            throw error(HttpStatus.BAD_REQUEST, "Counselor name and valid mobile are required");
        if (invitations.findByMobile(mobile).isPresent()) throw error(HttpStatus.CONFLICT, "Mobile already invited");
        CounselorInvitationEntity invitation = new CounselorInvitationEntity();
        invitation.setId(UUID.randomUUID());
        invitation.setFirstName(firstName);
        invitation.setLastName(lastName);
        invitation.setMobile(mobile);
        invitation.setCreatedBy(adminId);
        invitation.setCreatedAt(Instant.now());
        invitations.save(invitation);
    }

    private CounselorInvitationEntity requireInvitation(RoleApplicationEntity application) {
        boolean invitedByClinic = clinicInvitations.findByMobileAndStatus(application.getMobile(), "PENDING").stream()
                .anyMatch(invitation -> invitation.getFirstName().equals(application.getFirstName())
                        && invitation.getLastName().equals(application.getLastName())
                        && organizations.findById(invitation.getClinicId()).filter(organization -> organization.getStatus() == RoleRequestStatus.APPROVED).isPresent());
        CounselorInvitationEntity invitation = invitations.findByMobile(application.getMobile()).orElse(null);
        if (invitedByClinic && (invitation == null || !invitation.getFirstName().equals(application.getFirstName())
                || !invitation.getLastName().equals(application.getLastName())
                || (invitation.getClaimedBy() != null && !invitation.getClaimedBy().equals(application.getUserId())))) return null;
        if (invitation == null) {
            boolean clinicMobileExists = clinicInvitations.findByMobileAndStatus(application.getMobile(), "PENDING").stream()
                    .anyMatch(candidate -> organizations.findById(candidate.getClinicId())
                            .filter(organization -> organization.getStatus() == RoleRequestStatus.APPROVED).isPresent());
            if (clinicMobileExists) throw error(HttpStatus.CONFLICT, "Counselor invitation does not match");
            throw error(HttpStatus.CONFLICT, "Counselor invitation is required");
        }
        if (!invitation.getFirstName().equals(application.getFirstName()) || !invitation.getLastName().equals(application.getLastName())
                || (invitation.getClaimedBy() != null && !invitation.getClaimedBy().equals(application.getUserId())))
            throw error(HttpStatus.CONFLICT, "Counselor invitation does not match");
        return invitation;
    }

    private void editable(RoleApplicationEntity application) {
        if (application.getStatus() != RoleRequestStatus.DRAFT && application.getStatus() != RoleRequestStatus.CHANGES_REQUESTED && application.getStatus() != RoleRequestStatus.REJECTED)
            throw error(HttpStatus.CONFLICT, "Application cannot be edited");
    }

    private View view(RoleApplicationEntity value) {
        return new View(value.getId(), value.getUserId(), value.getRequestedRole(), value.getStatus(), value.getFirstName(), value.getLastName(),
                value.getNationalId(), value.getMobile(), value.isMobileVerified(), value.getOrganizationName(),
                value.getDocumentData() != null, value.getReviewNote(), value.getUpdatedAt());
    }

    private String clean(String value, int max) {
        if (value == null || value.isBlank()) return null;
        String result = value.trim();
        if (result.length() > max) throw error(HttpStatus.BAD_REQUEST, "Value is too long");
        return result;
    }

    private boolean blank(String value) { return value == null || value.isBlank(); }

    private boolean validNationalId(String value) {
        return value != null && value.matches("[0-9]{10}");
    }

    private String documentType(byte[] data) {
        if (data.length >= 5 && new String(data, 0, 5, StandardCharsets.US_ASCII).equals("%PDF-")) return "application/pdf";
        if (data.length >= 8 && MessageDigest.isEqual(java.util.Arrays.copyOf(data, 8), new byte[]{(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a})) return "image/png";
        if (data.length >= 3 && data[0] == (byte) 0xff && data[1] == (byte) 0xd8 && data[2] == (byte) 0xff) return "image/jpeg";
        throw error(HttpStatus.BAD_REQUEST, "Only PDF, PNG and JPEG documents are accepted");
    }

    private ResponseStatusException error(HttpStatus status, String message) { return new ResponseStatusException(status, message); }
}
