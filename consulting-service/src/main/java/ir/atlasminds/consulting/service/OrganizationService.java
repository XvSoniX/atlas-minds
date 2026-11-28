package ir.atlasminds.consulting.service;

import ir.atlasminds.consulting.domain.entity.MemberInvite;
import ir.atlasminds.consulting.domain.entity.Organization;
import ir.atlasminds.consulting.domain.entity.OrganizationMember;
import ir.atlasminds.consulting.domain.enums.MemberRole;
import ir.atlasminds.consulting.domain.enums.OrganizationStatus;
import ir.atlasminds.consulting.dto.CreateInviteRequest;
import ir.atlasminds.consulting.dto.CreateOrganizationRequest;
import ir.atlasminds.consulting.dto.InviteResponse;
import ir.atlasminds.consulting.dto.OrganizationMemberResponse;
import ir.atlasminds.consulting.dto.OrganizationResponse;
import ir.atlasminds.consulting.exception.BusinessRuleException;
import ir.atlasminds.consulting.exception.DuplicateResourceException;
import ir.atlasminds.consulting.exception.ResourceNotFoundException;
import ir.atlasminds.consulting.repository.MemberInviteRepository;
import ir.atlasminds.consulting.repository.OrganizationMemberRepository;
import ir.atlasminds.consulting.repository.OrganizationRepository;
import ir.atlasminds.consulting.security.TenantAccessGuard;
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

    @Transactional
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

    @Transactional(readOnly = true)
    public OrganizationResponse getOrganization(UUID orgId) {
        Organization org = organizationRepository.findById(orgId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization not found with id " + orgId));
        return OrganizationResponse.from(org);
    }

    @Transactional
    public InviteResponse createInvite(UUID orgId, CreateInviteRequest request) {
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

    @Transactional
    public OrganizationMemberResponse acceptInvite(String rawToken) {
        UUID currentUserId = tenantAccessGuard.getCurrentUserId();
        String tokenHash = sha256Hex(rawToken.strip());

        MemberInvite invite = inviteRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new ResourceNotFoundException("Invite not found or invalid token"));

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

    @Transactional(readOnly = true)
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
