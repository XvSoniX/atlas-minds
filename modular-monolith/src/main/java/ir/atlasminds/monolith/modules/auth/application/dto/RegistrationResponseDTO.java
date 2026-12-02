package ir.atlasminds.monolith.modules.auth.application.dto;

import ir.atlasminds.monolith.modules.auth.domain.enums.AccountStatusEnum;
import ir.atlasminds.monolith.modules.auth.domain.enums.IdentifierTypeEnum;

import java.util.UUID;

public record RegistrationResponseDTO(
        UUID id,
        String identifier,
        IdentifierTypeEnum identifierType,
        AccountStatusEnum status
) {
}
