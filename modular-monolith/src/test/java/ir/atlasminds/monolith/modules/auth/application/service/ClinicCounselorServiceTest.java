package ir.atlasminds.monolith.modules.auth.application.service;

import ir.atlasminds.monolith.modules.auth.domain.enums.BusinessRole;
import ir.atlasminds.monolith.modules.auth.domain.enums.RoleRequestStatus;
import ir.atlasminds.monolith.modules.auth.persistence.entity.ClinicCounselorInvitationEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.OrganizationApplicationEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.RoleApplicationEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.ClinicCounselorInvitationRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.OrganizationApplicationRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleApplicationRepository;
import ir.atlasminds.monolith.platform.BusinessOrganizationProvisioning;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ClinicCounselorServiceTest {
    @Mock ClinicCounselorInvitationRepository invitations;
    @Mock OrganizationApplicationRepository organizations;
    @Mock RoleApplicationRepository roles;
    @Mock BusinessOrganizationProvisioning provisioner;
    @Mock RoleOnboardingService onboarding;
    ClinicCounselorService service;
    UUID clinicId = UUID.randomUUID();
    UUID manager = UUID.randomUUID();
    UUID admin = UUID.randomUUID();

    @BeforeEach void setup() { service = new ClinicCounselorService(invitations, organizations, roles, provisioner, onboarding); }

    private OrganizationApplicationEntity clinic() {
        var entity = new OrganizationApplicationEntity();
        entity.setId(clinicId);
        entity.setKind("CLINIC");
        entity.setStatus(RoleRequestStatus.APPROVED);
        entity.setManagerId(manager);
        return entity;
    }

    @Test void managerCanInviteOnlyInTheirApprovedClinic() {
        when(organizations.findLocked(clinicId)).thenReturn(Optional.of(clinic()));
        when(roles.existsByUserIdAndRequestedRoleAndStatus(manager, BusinessRole.CLINIC_MANAGER, RoleRequestStatus.APPROVED)).thenReturn(true);
        when(invitations.save(any())).thenAnswer(call -> call.getArgument(0));
        var result = service.invite(manager, false, clinicId, new ClinicCounselorService.Invitation("Nima", "Test", "09123456781"));
        assertEquals("PENDING", result.status());
        assertThrows(ResponseStatusException.class, () -> service.invite(UUID.randomUUID(), false, clinicId,
                new ClinicCounselorService.Invitation("Nima", "Test", "09123456781")));
    }

    @Test void approvalRequiresOneMatchingVerifiedApprovedCounselor() {
        var invitation = new ClinicCounselorInvitationEntity();
        invitation.setId(UUID.randomUUID()); invitation.setClinicId(clinicId); invitation.setStatus("PENDING");
        invitation.setFirstName("Nima"); invitation.setLastName("Test"); invitation.setMobile("09123456781");
        when(invitations.findClinicId(invitation.getId())).thenReturn(Optional.of(clinicId));
        when(invitations.findLocked(invitation.getId())).thenReturn(Optional.of(invitation));
        when(organizations.findLocked(clinicId)).thenReturn(Optional.of(clinic()));
        when(roles.findByMobileAndRequestedRoleAndStatus("09123456781", BusinessRole.COUNSELOR, RoleRequestStatus.APPROVED))
                .thenReturn(List.of());
        assertThrows(ResponseStatusException.class, () -> service.review(admin, invitation.getId(), true, null));
        var role = new RoleApplicationEntity();
        role.setUserId(UUID.randomUUID()); role.setFirstName("Nima"); role.setLastName("Test"); role.setMobileVerified(true);
        when(roles.findByMobileAndRequestedRoleAndStatus("09123456781", BusinessRole.COUNSELOR, RoleRequestStatus.APPROVED))
                .thenReturn(List.of(role));
        var result = service.review(admin, invitation.getId(), true, null);
        assertEquals("ACTIVE", result.status());
        assertEquals(role.getUserId(), result.counselorId());
    }

    @Test void terminatingMembershipKeepsCounselorIdentity() {
        var invitation = new ClinicCounselorInvitationEntity();
        invitation.setId(UUID.randomUUID()); invitation.setClinicId(clinicId); invitation.setStatus("ACTIVE");
        UUID counselor = UUID.randomUUID(); invitation.setCounselorId(counselor);
        when(organizations.findLocked(clinicId)).thenReturn(Optional.of(clinic()));
        when(invitations.findLocked(invitation.getId())).thenReturn(Optional.of(invitation));
        var result = service.terminate(admin, true, clinicId, invitation.getId());
        assertEquals("ENDED", result.status());
        assertEquals(counselor, result.counselorId());
        verify(invitations, never()).delete(any());
    }
}
