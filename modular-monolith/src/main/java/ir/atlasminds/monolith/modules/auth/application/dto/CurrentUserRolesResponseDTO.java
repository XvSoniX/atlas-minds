package ir.atlasminds.monolith.modules.auth.application.dto;

import java.util.List;

public record CurrentUserRolesResponseDTO(
        List<String> roles
) {
}
