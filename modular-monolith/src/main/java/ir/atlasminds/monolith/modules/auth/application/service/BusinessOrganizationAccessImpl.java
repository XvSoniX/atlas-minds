package ir.atlasminds.monolith.modules.auth.application.service;

import ir.atlasminds.monolith.modules.auth.domain.enums.RoleRequestStatus;
import ir.atlasminds.monolith.modules.auth.persistence.repository.ClinicCounselorInvitationRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.OrganizationApplicationRepository;
import ir.atlasminds.monolith.platform.BusinessOrganizationAccess;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BusinessOrganizationAccessImpl implements BusinessOrganizationAccess {
    private final OrganizationApplicationRepository organizations;
    private final ClinicCounselorInvitationRepository memberships;
    public BusinessOrganizationAccessImpl(OrganizationApplicationRepository organizations, ClinicCounselorInvitationRepository memberships) {
        this.organizations = organizations;
        this.memberships = memberships;
    }
    @Transactional(readOnly = true)
    public boolean exists(UUID organizationId) { return organizations.existsById(organizationId); }
    @Transactional(readOnly = true)
    public boolean hasAccess(UUID organizationId, UUID userId) {
        return organizations.findById(organizationId).filter(organization -> organization.getStatus() == RoleRequestStatus.APPROVED)
                .filter(organization -> organization.getManagerId().equals(userId)
                        || memberships.existsByClinicIdAndCounselorIdAndStatus(organizationId, userId, "ACTIVE"))
                .isPresent();
    }
    @Transactional(readOnly = true)
    public boolean hasActiveClinicMembership(UUID userId) { return memberships.existsByCounselorIdAndStatus(userId, "ACTIVE"); }
}
