package ir.atlasminds.monolith.modules.auth.application.service;

import ir.atlasminds.monolith.modules.auth.domain.enums.BusinessRole;
import ir.atlasminds.monolith.modules.auth.domain.enums.RoleRequestStatus;
import ir.atlasminds.monolith.modules.auth.persistence.entity.ClinicCounselorInvitationEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.OrganizationApplicationEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.ClinicCounselorInvitationRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.OrganizationApplicationRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleApplicationRepository;
import ir.atlasminds.monolith.platform.BusinessOrganizationProvisioning;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ClinicCounselorService {
    public record Invitation(String firstName, String lastName, String mobile) {}
    public record View(UUID id, UUID clinicId, String firstName, String lastName, String mobile, String status,
                       UUID counselorId, UUID createdBy, UUID reviewedBy, String reviewNote, Instant createdAt, Instant updatedAt) {}
    private final ClinicCounselorInvitationRepository invitations;
    private final OrganizationApplicationRepository organizations;
    private final RoleApplicationRepository roles;
    private final BusinessOrganizationProvisioning provisioner;
    private final RoleOnboardingService onboarding;

    public ClinicCounselorService(ClinicCounselorInvitationRepository invitations, OrganizationApplicationRepository organizations,
                                  RoleApplicationRepository roles, BusinessOrganizationProvisioning provisioner, RoleOnboardingService onboarding) {
        this.invitations = invitations;
        this.organizations = organizations;
        this.roles = roles;
        this.provisioner = provisioner;
        this.onboarding = onboarding;
    }

    public record ClinicOption(UUID id, String name) {}
    @Transactional(readOnly = true)
    public List<ClinicOption> availableClinics() {
        return organizations.findByKindAndStatusOrderByNameAsc("CLINIC", RoleRequestStatus.APPROVED).stream().map(value -> new ClinicOption(value.getId(), value.getName())).toList();
    }

    @Transactional
    public View requestClinic(UUID userId, UUID applicationId, UUID clinicId) {
        var selected = organizations.findLocked(clinicId).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Clinic not found"));
        if (!selected.getKind().equals("CLINIC") || selected.getStatus() != RoleRequestStatus.APPROVED) throw error(HttpStatus.CONFLICT, "Approved clinic required");
        var application = onboarding.requestCounselorClinic(userId, applicationId);
        if (invitations.existsByClinicIdAndMobileAndStatusIn(clinicId, application.mobile(), List.of("ACTIVE", "COUNSELOR_REQUESTED")))
            throw error(HttpStatus.CONFLICT, "A pending or active invitation already exists");
        var existing = invitations.findByMobileAndStatus(application.mobile(), "PENDING").stream().filter(value -> value.getClinicId().equals(clinicId)).findFirst();
        var membership = existing.orElseGet(ClinicCounselorInvitationEntity::new);
        if (existing.isEmpty()) { membership.setId(UUID.randomUUID()); membership.setClinicId(clinicId); membership.setCreatedBy(userId); membership.setCreatedAt(Instant.now()); }
        membership.setCounselorId(userId);
        membership.setFirstName(application.firstName()); membership.setLastName(application.lastName()); membership.setMobile(application.mobile());
        membership.setStatus("COUNSELOR_REQUESTED"); membership.setUpdatedAt(Instant.now());
        return view(invitations.save(membership));
    }

    @Transactional
    public View decideRequest(UUID actor, boolean admin, UUID clinicId, UUID id, boolean approve, String note) {
        clinic(actor, admin, clinicId);
        var membership = locked(id);
        if (!membership.getClinicId().equals(clinicId)) throw error(HttpStatus.NOT_FOUND, "Invitation not found");
        if (!membership.getStatus().equals("COUNSELOR_REQUESTED") || membership.getCounselorId() == null) throw error(HttpStatus.CONFLICT, "Invitation is not pending");
        if (!approve && clean(note, 1000) == null) throw error(HttpStatus.BAD_REQUEST, "Rejection reason is required");
        onboarding.decideCounselorClinic(membership.getCounselorId(), actor, approve, note);
        if (approve) provisioner.ensureCounselor(clinicId, membership.getCounselorId());
        membership.setStatus(approve ? "ACTIVE" : "REJECTED"); membership.setReviewedBy(actor); membership.setReviewNote(clean(note, 1000)); membership.setUpdatedAt(Instant.now());
        return view(membership);
    }

    @Transactional
    public View invite(UUID actor, boolean admin, UUID clinicId, Invitation input) {
        clinic(actor, admin, clinicId);
        String firstName = clean(input.firstName(), 100);
        String lastName = clean(input.lastName(), 100);
        String mobile = clean(input.mobile(), 11);
        if (firstName == null || lastName == null || mobile == null || !mobile.matches("09[0-9]{9}"))
            throw error(HttpStatus.BAD_REQUEST, "Name and valid mobile are required");
        if (invitations.existsByClinicIdAndMobileAndStatusIn(clinicId, mobile, List.of("PENDING", "ACTIVE")))
            throw error(HttpStatus.CONFLICT, "A pending or active invitation already exists");
        ClinicCounselorInvitationEntity invitation = new ClinicCounselorInvitationEntity();
        invitation.setId(UUID.randomUUID());
        invitation.setClinicId(clinicId);
        invitation.setFirstName(firstName);
        invitation.setLastName(lastName);
        invitation.setMobile(mobile);
        invitation.setStatus("PENDING");
        invitation.setCreatedBy(actor);
        invitation.setCreatedAt(Instant.now());
        invitation.setUpdatedAt(invitation.getCreatedAt());
        var matching = roles.findByMobileAndRequestedRoleAndStatus(mobile, BusinessRole.COUNSELOR, RoleRequestStatus.APPROVED).stream()
                .filter(role -> role.isMobileVerified() && firstName.equals(role.getFirstName()) && lastName.equals(role.getLastName())).toList();
        if (matching.size() > 1) throw error(HttpStatus.CONFLICT, "Multiple counselors match this identity");
        if (matching.size() == 1) {
            invitation.setCounselorId(matching.getFirst().getUserId()); invitation.setStatus("ACTIVE");
            provisioner.ensureCounselor(clinicId, invitation.getCounselorId());
        }
        return view(invitations.save(invitation));
    }

    @Transactional
    public View update(UUID actor, boolean admin, UUID clinicId, UUID id, Invitation input) {
        clinic(actor, admin, clinicId);
        var invitation = locked(id);
        if (!invitation.getClinicId().equals(clinicId)) throw error(HttpStatus.NOT_FOUND, "Invitation not found");
        if (!List.of("PENDING", "ACTIVE").contains(invitation.getStatus())) throw error(HttpStatus.CONFLICT, "Invitation is not editable");
        String first = clean(input.firstName(), 100), last = clean(input.lastName(), 100), mobile = clean(input.mobile(), 11);
        if (first == null || last == null || mobile == null || !mobile.matches("09[0-9]{9}")) throw error(HttpStatus.BAD_REQUEST, "Name and valid mobile are required");
        if (!mobile.equals(invitation.getMobile()) && invitations.existsByClinicIdAndMobileAndStatusIn(clinicId, mobile, List.of("PENDING", "ACTIVE")))
            throw error(HttpStatus.CONFLICT, "A pending or active invitation already exists");
        boolean changed = !first.equals(invitation.getFirstName()) || !last.equals(invitation.getLastName()) || !mobile.equals(invitation.getMobile());
        if (changed && invitation.getStatus().equals("ACTIVE")) {
            provisioner.removeCounselor(clinicId, invitation.getCounselorId());
            invitation.setCounselorId(null); invitation.setStatus("PENDING");
        }
        invitation.setFirstName(first); invitation.setLastName(last); invitation.setMobile(mobile); invitation.setUpdatedAt(Instant.now());
        if (changed) {
            var matching = roles.findByMobileAndRequestedRoleAndStatus(mobile, BusinessRole.COUNSELOR, RoleRequestStatus.APPROVED).stream()
                    .filter(role -> role.isMobileVerified() && first.equals(role.getFirstName()) && last.equals(role.getLastName())).toList();
            if (matching.size() > 1) throw error(HttpStatus.CONFLICT, "Multiple counselors match this identity");
            if (matching.size() == 1) {
                invitation.setCounselorId(matching.getFirst().getUserId()); invitation.setStatus("ACTIVE");
                provisioner.ensureCounselor(clinicId, invitation.getCounselorId());
            }
        }
        return view(invitation);
    }

    @Transactional(readOnly = true)
    public boolean hasActiveMembership(UUID counselorId) { return invitations.existsByCounselorIdAndStatus(counselorId, "ACTIVE"); }

    @Transactional
    public List<View> list(UUID actor, boolean admin, UUID clinicId) {
        clinic(actor, admin, clinicId);
        return invitations.findByClinicIdOrderByCreatedAtAsc(clinicId).stream().map(this::view).toList();
    }

    @Transactional(readOnly = true)
    public List<View> pending() {
        return invitations.findByStatusOrderByCreatedAtAsc("PENDING").stream().map(this::view).toList();
    }

    @Transactional(readOnly = true)
    public List<View> mine(UUID counselorId) {
        return invitations.findByCounselorIdAndStatusOrderByCreatedAtAsc(counselorId, "ACTIVE").stream().map(this::view).toList();
    }

    @Transactional
    public View review(UUID admin, UUID invitationId, boolean approve, String note) {
        UUID clinicId = invitations.findClinicId(invitationId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Invitation not found"));
        OrganizationApplicationEntity currentClinic = clinic(admin, true, clinicId);
        ClinicCounselorInvitationEntity invitation = locked(invitationId);
        if (!invitation.getStatus().equals("PENDING")) throw error(HttpStatus.CONFLICT, "Invitation is not pending");
        String reason = clean(note, 1000);
        if (!approve && reason == null) throw error(HttpStatus.BAD_REQUEST, "Rejection reason is required");
        if (approve) {
            var matching = roles.findByMobileAndRequestedRoleAndStatus(invitation.getMobile(), BusinessRole.COUNSELOR, RoleRequestStatus.APPROVED).stream()
                    .filter(role -> role.isMobileVerified() && invitation.getFirstName().equals(role.getFirstName())
                            && invitation.getLastName().equals(role.getLastName())).toList();
            if (matching.size() != 1) throw error(HttpStatus.CONFLICT, "Exactly one approved counselor with matching verified identity is required");
            invitation.setCounselorId(matching.getFirst().getUserId());
            if (invitation.getCounselorId().equals(currentClinic.getManagerId()))
                throw error(HttpStatus.CONFLICT, "Clinic manager already has access");
            provisioner.ensureCounselor(invitation.getClinicId(), invitation.getCounselorId());
        }
        invitation.setStatus(approve ? "ACTIVE" : "REJECTED");
        invitation.setReviewedBy(admin);
        invitation.setReviewNote(reason);
        invitation.setUpdatedAt(Instant.now());
        return view(invitation);
    }

    @Transactional
    public View terminate(UUID actor, boolean admin, UUID clinicId, UUID id) {
        clinic(actor, admin, clinicId);
        ClinicCounselorInvitationEntity invitation = locked(id);
        if (!invitation.getClinicId().equals(clinicId)) throw error(HttpStatus.NOT_FOUND, "Invitation not found");
        if (!invitation.getStatus().equals("ACTIVE") && !invitation.getStatus().equals("PENDING"))
            throw error(HttpStatus.CONFLICT, "Invitation is not active or pending");
        if (invitation.getStatus().equals("ACTIVE")) provisioner.removeCounselor(clinicId, invitation.getCounselorId());
        invitation.setStatus(invitation.getStatus().equals("ACTIVE") ? "ENDED" : "CANCELLED");
        invitation.setUpdatedAt(Instant.now());
        return view(invitation);
    }

    private OrganizationApplicationEntity clinic(UUID actor, boolean admin, UUID clinicId) {
        var clinic = organizations.findLocked(clinicId).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Clinic not found"));
        if (!clinic.getKind().equals("CLINIC") || clinic.getStatus() != RoleRequestStatus.APPROVED)
            throw error(HttpStatus.CONFLICT, "Approved clinic required");
        if (!admin && (!clinic.getManagerId().equals(actor)
                || !roles.existsByUserIdAndRequestedRoleAndStatus(actor, BusinessRole.CLINIC_MANAGER, RoleRequestStatus.APPROVED)))
            throw error(HttpStatus.FORBIDDEN, "Clinic manager required");
        return clinic;
    }

    private ClinicCounselorInvitationEntity locked(UUID id) {
        return invitations.findLocked(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Invitation not found"));
    }
    private String clean(String value, int max) {
        if (value == null || value.isBlank()) return null;
        String cleaned = value.trim();
        if (cleaned.length() > max) throw error(HttpStatus.BAD_REQUEST, "Value too long");
        return cleaned;
    }
    private View view(ClinicCounselorInvitationEntity value) {
        return new View(value.getId(), value.getClinicId(), value.getFirstName(), value.getLastName(), value.getMobile(), value.getStatus(),
                value.getCounselorId(), value.getCreatedBy(), value.getReviewedBy(), value.getReviewNote(), value.getCreatedAt(), value.getUpdatedAt());
    }
    private ResponseStatusException error(HttpStatus status, String message) { return new ResponseStatusException(status, message); }
}
