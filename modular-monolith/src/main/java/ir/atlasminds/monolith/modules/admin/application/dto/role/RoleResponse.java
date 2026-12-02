package ir.atlasminds.monolith.modules.admin.application.dto.role;

import java.util.UUID;

public record RoleResponse(
        UUID id,
        String name,
        String description
) {
}
