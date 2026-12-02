package ir.atlasminds.monolith.modules.auth.application.dto;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record AssignRoleRequestDTO(
        @NotNull(message = "{role.id.required}")
        UUID roleId
) {
}
