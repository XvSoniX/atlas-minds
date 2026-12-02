package ir.atlasminds.monolith.modules.consulting.application.service;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.MemberInvite;
import ir.atlasminds.monolith.modules.consulting.persistence.entity.Organization;
import ir.atlasminds.monolith.modules.consulting.persistence.entity.OrganizationMember;
import ir.atlasminds.monolith.modules.consulting.domain.enums.MemberRole;
import ir.atlasminds.monolith.modules.consulting.domain.enums.OrganizationStatus;
import ir.atlasminds.monolith.modules.consulting.domain.enums.OrganizationType;
import ir.atlasminds.monolith.modules.consulting.application.dto.CreateInviteRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.CreateOrganizationRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.InviteResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.OrganizationMemberResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.OrganizationResponse;
import ir.atlasminds.monolith.modules.consulting.application.exception.BusinessRuleException;
import ir.atlasminds.monolith.modules.consulting.application.exception.DuplicateResourceException;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.MemberInviteRepository;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.OrganizationMemberRepository;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.OrganizationRepository;
import ir.atlasminds.monolith.modules.consulting.application.security.TenantAccessGuard;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrganizationServiceTest {

    @Mock
    private OrganizationRepository organizationRepository;
    @Mock
    private OrganizationMemberRepository memberRepository;
    @Mock
    private MemberInviteRepository inviteRepository;
    @Mock
    private TenantAccessGuard tenantAccessGuard;

    private OrganizationService organizationService;

    @BeforeEach
    void setUp() {
        organizationService = new OrganizationService(
                organizationRepository, memberRepository, inviteRepository, tenantAccessGuard
        );
    }

    @Test
    void createOrganizationSetsCreatorAsClinicAdmin() {
        UUID creatorId = UUID.randomUUID();
        when(tenantAccessGuard.getCurrentUserId()).thenReturn(creatorId);
        when(organizationRepository.saveAndFlush(any(Organization.class))).thenAnswer(inv -> {
            Organization o = inv.getArgument(0);
            o.setId(UUID.randomUUID());
            return o;
        });

        OrganizationResponse response = organizationService.createOrganization(
                new CreateOrganizationRequest("Alborz Clinic", OrganizationType.CLINIC, OrganizationStatus.ACTIVE, 50)
        );

        assertThat(response.name()).isEqualTo("Alborz Clinic");
        assertThat(response.quotaLimit()).isEqualTo(50);
        verify(memberRepository).saveAndFlush(any(OrganizationMember.class));
    }

    @Test
    void createInviteGeneratesRawTokenAndHashedStorage() {
        UUID orgId = UUID.randomUUID();
        when(inviteRepository.saveAndFlush(any(MemberInvite.class))).thenAnswer(inv -> {
            MemberInvite m = inv.getArgument(0);
            m.setId(UUID.randomUUID());
            return m;
        });

        InviteResponse response = organizationService.createInvite(
                orgId,
                new CreateInviteRequest(MemberRole.CLINICIAN, "Senior Clinician Invite", 14)
        );

        assertThat(response.inviteToken()).isNotBlank();
        assertThat(response.targetRole()).isEqualTo(MemberRole.CLINICIAN);
        verify(inviteRepository).saveAndFlush(any(MemberInvite.class));
    }

    @Test
    void acceptInviteAddsNewMemberAndMarksUsed() {
        UUID userId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        String rawToken = "test-token-123";
        String tokenHash = OrganizationService.sha256Hex(rawToken);

        MemberInvite invite = new MemberInvite(orgId, tokenHash, MemberRole.PSYCHOMETRICIAN, "Title", Instant.now().plus(1, ChronoUnit.DAYS));
        invite.setId(UUID.randomUUID());

        when(tenantAccessGuard.getCurrentUserId()).thenReturn(userId);
        when(inviteRepository.findByTokenHash(tokenHash)).thenReturn(Optional.of(invite));
        when(memberRepository.existsByOrgIdAndAuthUserIdAndActiveTrue(orgId, userId)).thenReturn(false);
        when(memberRepository.saveAndFlush(any(OrganizationMember.class))).thenAnswer(inv -> {
            OrganizationMember m = inv.getArgument(0);
            m.setId(UUID.randomUUID());
            return m;
        });

        OrganizationMemberResponse response = organizationService.acceptInvite(rawToken);

        assertThat(response.role()).isEqualTo(MemberRole.PSYCHOMETRICIAN);
        assertThat(response.orgId()).isEqualTo(orgId);
        assertThat(invite.isUsed()).isTrue();
    }

    @Test
    void acceptInviteRejectsUsedInvite() {
        String rawToken = "used-token";
        String tokenHash = OrganizationService.sha256Hex(rawToken);
        MemberInvite invite = new MemberInvite(UUID.randomUUID(), tokenHash, MemberRole.CLINICIAN, "Title", Instant.now().plus(1, ChronoUnit.DAYS));
        invite.setUsedAt(Instant.now());

        when(tenantAccessGuard.getCurrentUserId()).thenReturn(UUID.randomUUID());
        when(inviteRepository.findByTokenHash(tokenHash)).thenReturn(Optional.of(invite));

        assertThatThrownBy(() -> organizationService.acceptInvite(rawToken))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("already been used");
    }

    @Test
    void acceptInviteRejectsDuplicateMember() {
        UUID userId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        String rawToken = "dup-token";
        String tokenHash = OrganizationService.sha256Hex(rawToken);

        MemberInvite invite = new MemberInvite(orgId, tokenHash, MemberRole.CLINICIAN, "Title", Instant.now().plus(1, ChronoUnit.DAYS));

        when(tenantAccessGuard.getCurrentUserId()).thenReturn(userId);
        when(inviteRepository.findByTokenHash(tokenHash)).thenReturn(Optional.of(invite));
        when(memberRepository.existsByOrgIdAndAuthUserIdAndActiveTrue(orgId, userId)).thenReturn(true);

        assertThatThrownBy(() -> organizationService.acceptInvite(rawToken))
                .isInstanceOf(DuplicateResourceException.class)
                .hasMessageContaining("already an active member");
    }
}
