package ir.atlasminds.monolith.modules.user.application.security;

import ir.atlasminds.monolith.modules.user.application.exception.ProfileAccessDeniedException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class CurrentUser {

    public UUID requireSubject() {
        Authentication authentication = authentication();
        try {
            return UUID.fromString(authentication.getName());
        } catch (IllegalArgumentException exception) {
            throw new ProfileAccessDeniedException("Authenticated subject is not a user id");
        }
    }

    public boolean isAdmin() {
        Authentication authentication = authentication();
        for (GrantedAuthority authority : authentication.getAuthorities()) {
            if ("ROLE_ADMIN".equals(authority.getAuthority())) {
                return true;
            }
        }
        return false;
    }

    private Authentication authentication() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {
            throw new ProfileAccessDeniedException("Authentication is required");
        }
        return authentication;
    }
}
