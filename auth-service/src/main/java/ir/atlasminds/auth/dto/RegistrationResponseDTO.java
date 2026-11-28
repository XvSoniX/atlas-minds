package ir.atlasminds.auth.dto;

import ir.atlasminds.auth.domain.enums.AccountStatusEnum;
import ir.atlasminds.auth.domain.enums.IdentifierTypeEnum;

import java.util.UUID;

public record RegistrationResponseDTO(
        UUID id,
        String identifier,
        IdentifierTypeEnum identifierType,
        AccountStatusEnum status
) {
}
