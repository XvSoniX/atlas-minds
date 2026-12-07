package ir.atlasminds.monolith.modules.auth.application.service;

import ir.atlasminds.monolith.modules.auth.domain.enums.BusinessRole;
import ir.atlasminds.monolith.modules.auth.domain.enums.RoleRequestStatus;
import ir.atlasminds.monolith.modules.auth.persistence.entity.OrganizationApplicationEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.OrganizationApplicationRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleApplicationRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.ClinicCounselorInvitationRepository;
import ir.atlasminds.monolith.platform.BusinessOrganizationProvisioning;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class OrganizationApplicationService {
    public enum Kind { SCHOOL, CLINIC }
    public record Draft(String name, String centerType, String licenseNumber, String licenseIssuer,
                        LocalDate licenseExpiresOn, String address, String telephone) {}
    public record View(UUID id, UUID managerId, String kind, RoleRequestStatus status, String name,
                       String centerType, String licenseNumber, String licenseIssuer, LocalDate licenseExpiresOn,
                       String address, String telephone, boolean hasDocument, String reviewNote, Instant updatedAt) {}
    public record Document(String contentType, byte[] data) {}
    private final OrganizationApplicationRepository organizations;
    private final RoleApplicationRepository roles;
    private final BusinessOrganizationProvisioning provisioner;
    private final ClinicCounselorInvitationRepository memberships;

    public OrganizationApplicationService(OrganizationApplicationRepository organizations, RoleApplicationRepository roles, BusinessOrganizationProvisioning provisioner,
                                          ClinicCounselorInvitationRepository memberships) {
        this.organizations = organizations;
        this.roles = roles;
        this.provisioner = provisioner;
        this.memberships = memberships;
    }

    @Transactional
    public View create(UUID managerId, Kind kind, Draft input) {
        requireManager(managerId, kind);
        OrganizationApplicationEntity entity = new OrganizationApplicationEntity();
        entity.setId(UUID.randomUUID());
        entity.setManagerId(managerId);
        entity.setKind(kind.name());
        entity.setStatus(RoleRequestStatus.DRAFT);
        entity.setCreatedAt(Instant.now());
        update(entity, input);
        return view(organizations.save(entity));
    }

    @Transactional
    public View edit(UUID managerId, UUID id, Draft input) {
        OrganizationApplicationEntity entity = owned(managerId, id);
        editable(entity);
        update(entity, input);
        entity.setStatus(RoleRequestStatus.DRAFT);
        return view(entity);
    }

    @Transactional
    public void document(UUID managerId, UUID id, MultipartFile file) {
        OrganizationApplicationEntity entity = owned(managerId, id);
        editable(entity);
        if (file.isEmpty() || file.getSize() > 5 * 1024 * 1024) throw error(HttpStatus.BAD_REQUEST, "Invalid document size");
        try {
            byte[] bytes = file.getBytes();
            String type;
            if (bytes.length >= 5 && new String(bytes, 0, 5, StandardCharsets.US_ASCII).equals("%PDF-")) type = "application/pdf";
            else if (bytes.length >= 8 && java.util.Arrays.equals(java.util.Arrays.copyOf(bytes, 8), new byte[]{(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a})) type = "image/png";
            else if (bytes.length >= 3 && bytes[0] == (byte) 0xff && bytes[1] == (byte) 0xd8 && bytes[2] == (byte) 0xff) type = "image/jpeg";
            else throw error(HttpStatus.BAD_REQUEST, "Only PDF, PNG and JPEG are accepted");
            entity.setDocumentData(bytes);
            entity.setDocumentContentType(type);
            entity.setUpdatedAt(Instant.now());
        } catch (IOException ex) { throw error(HttpStatus.BAD_REQUEST, "Cannot read document"); }
    }

    @Transactional
    public View submit(UUID managerId, UUID id) {
        OrganizationApplicationEntity entity = owned(managerId, id);
        editable(entity);
        requireManager(managerId, Kind.valueOf(entity.getKind()));
        if (entity.getName() == null) throw error(HttpStatus.BAD_REQUEST, "Name is required");
        if (entity.getKind().equals("CLINIC") && (entity.getCenterType() == null || entity.getAddress() == null
                || entity.getTelephone() == null || entity.getDocumentData() == null))
            throw error(HttpStatus.BAD_REQUEST, "Clinic type, address, telephone and license image are required");
        entity.setStatus(RoleRequestStatus.PENDING);
        entity.setReviewNote(null);
        entity.setUpdatedAt(Instant.now());
        return view(entity);
    }

    @Transactional(readOnly = true)
    public List<View> mine(UUID managerId) {
        return organizations.findByManagerIdOrderByCreatedAtAsc(managerId).stream().map(this::view).toList();
    }

    @Transactional(readOnly = true)
    public List<View> pending() {
        return organizations.findByStatusOrderByUpdatedAtAsc(RoleRequestStatus.PENDING).stream().map(this::view).toList();
    }

    @Transactional(readOnly = true)
    public List<View> all() {
        return organizations.findAll().stream().map(this::view).toList();
    }

    @Transactional
    public View reconcile(UUID id) {
        var entity = organizations.findLocked(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Organization not found"));
        if (entity.getStatus() != RoleRequestStatus.APPROVED) throw error(HttpStatus.CONFLICT, "Approved organization required");
        provisioner.ensureOrganization(entity.getId(), entity.getName(), entity.getKind(), entity.getManagerId());
        var invitations = memberships.findByClinicIdOrderByCreatedAtAsc(id);
        invitations.stream().filter(invitation -> invitation.getStatus().equals("ENDED") && invitation.getCounselorId() != null)
                .forEach(invitation -> provisioner.removeCounselor(id, invitation.getCounselorId()));
        invitations.stream().filter(invitation -> invitation.getStatus().equals("ACTIVE") && invitation.getCounselorId() != null)
                .forEach(invitation -> provisioner.ensureCounselor(id, invitation.getCounselorId()));
        return view(entity);
    }

    @Transactional(readOnly = true)
    public Document reviewDocument(UUID id) {
        OrganizationApplicationEntity entity = organizations.findById(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Organization not found"));
        if (entity.getDocumentData() == null) throw error(HttpStatus.NOT_FOUND, "Document not found");
        return new Document(entity.getDocumentContentType(), entity.getDocumentData());
    }

    @Transactional
    public View review(UUID reviewer, UUID id, RoleRequestStatus decision, String note) {
        OrganizationApplicationEntity entity = organizations.findLocked(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Organization not found"));
        if (decision != RoleRequestStatus.APPROVED && decision != RoleRequestStatus.REJECTED && decision != RoleRequestStatus.CHANGES_REQUESTED)
            throw error(HttpStatus.BAD_REQUEST, "Invalid decision");
        String reason = clean(note, 1000);
        if (decision != RoleRequestStatus.APPROVED && reason == null) throw error(HttpStatus.BAD_REQUEST, "Review reason required");
        if (decision == RoleRequestStatus.APPROVED) {
            requireManager(entity.getManagerId(), Kind.valueOf(entity.getKind()));
            provisioner.ensureOrganization(entity.getId(), entity.getName(), entity.getKind(), entity.getManagerId());
        }
        entity.setStatus(decision);
        entity.setReviewerId(reviewer);
        entity.setReviewNote(reason);
        entity.setUpdatedAt(Instant.now());
        return view(entity);
    }

    @Transactional
    public View adminUpdate(UUID id, Draft input) {
        OrganizationApplicationEntity entity = organizations.findLocked(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Organization not found"));
        update(entity, input);
        if (entity.getStatus() == RoleRequestStatus.APPROVED && entity.getName() != null) {
            provisioner.ensureOrganization(entity.getId(), entity.getName(), entity.getKind(), entity.getManagerId());
        }
        return view(entity);
    }

    @Transactional
    public void adminDelete(UUID id) {
        OrganizationApplicationEntity entity = organizations.findLocked(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Organization not found"));
        organizations.delete(entity);
    }

    private OrganizationApplicationEntity owned(UUID managerId, UUID id) {
        OrganizationApplicationEntity entity = organizations.findLocked(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Organization not found"));
        if (!entity.getManagerId().equals(managerId)) throw error(HttpStatus.NOT_FOUND, "Organization not found");
        requireManager(managerId, Kind.valueOf(entity.getKind()));
        return entity;
    }

    private void requireManager(UUID userId, Kind kind) {
        BusinessRole role = kind == Kind.SCHOOL ? BusinessRole.SCHOOL_MANAGER : BusinessRole.CLINIC_MANAGER;
        if (!roles.existsByUserIdAndRequestedRoleAndStatus(userId, role, RoleRequestStatus.APPROVED))
            throw error(HttpStatus.FORBIDDEN, "Approved manager role required");
    }

    private void editable(OrganizationApplicationEntity entity) {
        if (entity.getStatus() != RoleRequestStatus.DRAFT && entity.getStatus() != RoleRequestStatus.CHANGES_REQUESTED && entity.getStatus() != RoleRequestStatus.REJECTED)
            throw error(HttpStatus.CONFLICT, "Organization cannot be edited");
    }

    private void update(OrganizationApplicationEntity entity, Draft input) {
        entity.setName(clean(input.name(), 200));
        entity.setCenterType(clean(input.centerType(), 100));
        entity.setLicenseNumber(clean(input.licenseNumber(), 100));
        entity.setLicenseIssuer(clean(input.licenseIssuer(), 200));
        entity.setLicenseExpiresOn(input.licenseExpiresOn());
        entity.setAddress(clean(input.address(), 500));
        entity.setTelephone(clean(input.telephone(), 30));
        entity.setUpdatedAt(Instant.now());
    }

    private String clean(String value, int max) {
        if (value == null || value.isBlank()) return null;
        String cleaned = value.trim();
        if (cleaned.length() > max) throw error(HttpStatus.BAD_REQUEST, "Value is too long");
        return cleaned;
    }

    private View view(OrganizationApplicationEntity value) {
        return new View(value.getId(), value.getManagerId(), value.getKind(), value.getStatus(), value.getName(), value.getCenterType(),
                value.getLicenseNumber(), value.getLicenseIssuer(), value.getLicenseExpiresOn(), value.getAddress(), value.getTelephone(),
                value.getDocumentData() != null, value.getReviewNote(), value.getUpdatedAt());
    }

    private ResponseStatusException error(HttpStatus status, String message) { return new ResponseStatusException(status, message); }
}
