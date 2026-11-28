package ir.atlasminds.consulting.security;

import ir.atlasminds.consulting.domain.enums.MemberRole;
import ir.atlasminds.consulting.exception.TenantAccessDeniedException;
import ir.atlasminds.consulting.repository.OrganizationMemberRepository;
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
        UUID userId = getCurrentUserId();
        if (!memberRepository.existsByOrgIdAndAuthUserIdAndActiveTrue(orgId, userId)) {
            throw new TenantAccessDeniedException("User is not an active member of organization " + orgId);
        }
    }

    public void requireRole(UUID orgId, MemberRole role) {
        UUID userId = getCurrentUserId();
        if (!memberRepository.existsByOrgIdAndAuthUserIdAndRoleAndActiveTrue(orgId, userId, role)) {
            throw new TenantAccessDeniedException("User does not have role " + role + " in organization " + orgId);
        }
    }
}
