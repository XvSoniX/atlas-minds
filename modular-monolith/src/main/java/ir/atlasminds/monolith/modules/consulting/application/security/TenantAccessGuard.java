package ir.atlasminds.monolith.modules.consulting.application.security;

import ir.atlasminds.monolith.modules.consulting.domain.enums.MemberRole;
import ir.atlasminds.monolith.modules.consulting.application.exception.TenantAccessDeniedException;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.OrganizationMemberRepository;
import ir.atlasminds.monolith.platform.BusinessOrganizationAccess;
import ir.atlasminds.monolith.platform.BusinessOrganizationProvisioning;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
@RequiredArgsConstructor
public class TenantAccessGuard {

    private final OrganizationMemberRepository memberRepository;
    private final BusinessOrganizationAccess businessOrganizations;
    private final BusinessOrganizationProvisioning businessProvisioner;

    public UUID getCurrentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            throw new TenantAccessDeniedException("Unauthenticated user");
        }
        if (auth.getPrincipal() instanceof Jwt jwt) {
            return UUID.fromString(jwt.getSubject());
        }
        try {
            return UUID.fromString(auth.getName());
        } catch (IllegalArgumentException e) {
            throw new TenantAccessDeniedException("Invalid authenticated user ID");
        }
    }

    public void requireActiveMember(UUID orgId) {
        if (isAdmin()) return;
        UUID userId = getCurrentUserId();
        if (businessProvisioner.isProjected(orgId)) {
            if (!businessOrganizations.hasAccess(orgId, userId))
                throw new TenantAccessDeniedException("Active approved organization membership required");
        }
        if (!memberRepository.existsByOrgIdAndAuthUserIdAndActiveTrue(orgId, userId)) {
            throw new TenantAccessDeniedException("User is not an active member of organization " + orgId);
        }
    }

    public void requireRole(UUID orgId, MemberRole role) {
        if (isAdmin()) return;
        UUID userId = getCurrentUserId();
        if (businessProvisioner.isProjected(orgId)) requireActiveMember(orgId);
        if (!memberRepository.existsByOrgIdAndAuthUserIdAndRoleAndActiveTrue(orgId, userId, role)) {
            throw new TenantAccessDeniedException("User does not have role " + role + " in organization " + orgId);
        }
    }

    public boolean isBusinessOrganization(UUID orgId) { return businessProvisioner.isProjected(orgId) || businessOrganizations.exists(orgId); }

    private boolean isAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.isAuthenticated() && auth.getAuthorities().stream()
                .anyMatch(authority -> authority.getAuthority().equals("ROLE_ADMIN"));
    }
}
