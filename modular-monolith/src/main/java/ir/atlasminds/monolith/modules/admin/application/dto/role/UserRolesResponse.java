package ir.atlasminds.monolith.modules.admin.application.dto.role;

import java.util.List;
import java.util.UUID;

public record UserRolesResponse(
        UUID userId,
        List<String> roles
) {
}
