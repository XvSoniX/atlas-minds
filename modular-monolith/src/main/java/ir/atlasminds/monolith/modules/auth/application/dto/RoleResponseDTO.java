package ir.atlasminds.monolith.modules.auth.application.dto;

import java.util.UUID;

public record RoleResponseDTO(
        UUID id,
        String name,
        String description
) {
}
