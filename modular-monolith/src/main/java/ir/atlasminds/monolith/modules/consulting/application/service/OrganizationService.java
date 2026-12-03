package ir.atlasminds.monolith.modules.consulting.application.service;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.MemberInvite;
import ir.atlasminds.monolith.modules.consulting.persistence.entity.Organization;
import ir.atlasminds.monolith.modules.consulting.persistence.entity.OrganizationMember;
import ir.atlasminds.monolith.modules.consulting.domain.enums.MemberRole;
import ir.atlasminds.monolith.modules.consulting.domain.enums.OrganizationStatus;
import ir.atlasminds.monolith.modules.consulting.application.dto.CreateInviteRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.CreateOrganizationRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.InviteResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.OrganizationMemberResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.OrganizationResponse;
import ir.atlasminds.monolith.modules.consulting.application.exception.BusinessRuleException;
import ir.atlasminds.monolith.modules.consulting.application.exception.DuplicateResourceException;
import ir.atlasminds.monolith.modules.consulting.application.exception.ResourceNotFoundException;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.MemberInviteRepository;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.OrganizationMemberRepository;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.OrganizationRepository;
import ir.atlasminds.monolith.modules.consulting.application.security.TenantAccessGuard;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OrganizationService {

    private final OrganizationRepository organizationRepository;
    private final OrganizationMemberRepository memberRepository;
    private final MemberInviteRepository inviteRepository;
    private final TenantAccessGuard tenantAccessGuard;
    private final SecureRandom secureRandom = new SecureRandom();

    @Transactional("consultingTransactionManager")
    public OrganizationResponse createOrganization(CreateOrganizationRequest request) {
        UUID creatorId = tenantAccessGuard.getCurrentUserId();
        Organization org = new Organization(
                request.name().strip(),
                request.type(),
                request.status() != null ? request.status() : OrganizationStatus.ACTIVE,
                request.quotaLimit() > 0 ? request.quotaLimit() : 100
        );
        Organization saved = organizationRepository.saveAndFlush(org);

        // Creator automatically becomes CLINIC_ADMIN
        OrganizationMember adminMember = new OrganizationMember(saved.getId(), creatorId, MemberRole.CLINIC_ADMIN);
        memberRepository.saveAndFlush(adminMember);

        return OrganizationResponse.from(saved);
    }

    @Transactional(transactionManager = "consultingTransactionManager", readOnly = true)
    public OrganizationResponse getOrganization(UUID orgId) {
        tenantAccessGuard.requireActiveMember(orgId);
        Organization org = organizationRepository.findById(orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization not found with id " + orgId));
        return OrganizationResponse.from(org);
    }

    @Transactional("consultingTransactionManager")
    public InviteResponse createInvite(UUID orgId, CreateInviteRequest request) {
        if (tenantAccessGuard.isBusinessOrganization(orgId)) throw new BusinessRuleException("Use the clinic counselor invitation workflow");
        tenantAccessGuard.requireRole(orgId, MemberRole.CLINIC_ADMIN);

        byte[] randomBytes = new byte[32];
        secureRandom.nextBytes(randomBytes);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
        String tokenHash = sha256Hex(rawToken);

        int days = (request.validityDays() != null && request.validityDays() > 0) ? request.validityDays() : 30;
        Instant expiresAt = Instant.now().plus(days, ChronoUnit.DAYS);

        MemberInvite invite = new MemberInvite(orgId, tokenHash, request.targetRole(), request.title(), expiresAt);
        MemberInvite saved = inviteRepository.saveAndFlush(invite);

        return new InviteResponse(saved.getId(), orgId, saved.getTargetRole(), saved.getTitle(), saved.getExpiresAt(), rawToken, saved.getCreatedAt());
    }

    @Transactional("consultingTransactionManager")
    public OrganizationMemberResponse acceptInvite(String rawToken) {
        UUID currentUserId = tenantAccessGuard.getCurrentUserId();
        String tokenHash = sha256Hex(rawToken.strip());

        MemberInvite invite = inviteRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new ResourceNotFoundException("Invite not found or invalid token"));

        if (tenantAccessGuard.isBusinessOrganization(invite.getOrgId())) throw new BusinessRuleException("Use the clinic counselor invitation workflow");

        if (invite.isUsed()) {
            throw new BusinessRuleException("Invite has already been used");
        }
        if (invite.isExpired()) {
            throw new BusinessRuleException("Invite has expired");
        }

        if (memberRepository.existsByOrgIdAndAuthUserIdAndActiveTrue(invite.getOrgId(), currentUserId)) {
            throw new DuplicateResourceException("User is already an active member of this organization");
        }

        invite.setUsedByUserId(currentUserId);
        invite.setUsedAt(Instant.now());
        inviteRepository.saveAndFlush(invite);

        OrganizationMember newMember = new OrganizationMember(invite.getOrgId(), currentUserId, invite.getTargetRole());
        OrganizationMember savedMember = memberRepository.saveAndFlush(newMember);

        return OrganizationMemberResponse.from(savedMember);
    }

    @Transactional(transactionManager = "consultingTransactionManager", readOnly = true)
    public List<OrganizationMemberResponse> getMembers(UUID orgId) {
        tenantAccessGuard.requireActiveMember(orgId);
        return memberRepository.findByOrgIdAndActiveTrue(orgId).stream()
                .map(OrganizationMemberResponse::from)
                .toList();
    }

    public static String sha256Hex(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
    }
}
