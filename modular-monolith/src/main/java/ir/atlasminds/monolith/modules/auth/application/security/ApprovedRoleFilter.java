package ir.atlasminds.monolith.modules.auth.application.security;

import ir.atlasminds.monolith.modules.auth.domain.enums.BusinessRole;
import ir.atlasminds.monolith.modules.auth.domain.enums.RoleRequestStatus;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleApplicationRepository;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Component;

@Component
public class ApprovedRoleFilter {
    private final RoleApplicationRepository applications;

    public ApprovedRoleFilter(RoleApplicationRepository applications) { this.applications = applications; }

    public List<String> filter(UUID userId, List<String> roles) {
        return roles.stream().filter(name -> Arrays.stream(BusinessRole.values())
                .filter(role -> role.authority().equals(name))
                .findFirst()
                .map(role -> applications.existsByUserIdAndRequestedRoleAndStatus(userId, role, RoleRequestStatus.APPROVED))
                .orElse(true)).toList();
    }
}
