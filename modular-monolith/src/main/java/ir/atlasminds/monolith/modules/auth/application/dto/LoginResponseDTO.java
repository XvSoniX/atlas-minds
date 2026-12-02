package ir.atlasminds.monolith.modules.auth.application.dto;

import ir.atlasminds.monolith.modules.auth.domain.enums.AccountStatusEnum;
import ir.atlasminds.monolith.modules.auth.domain.enums.IdentifierTypeEnum;

import java.time.Instant;
import java.util.UUID;

public record LoginResponseDTO(
        UUID id,
        String identifier,
        IdentifierTypeEnum identifierType,
        AccountStatusEnum status,
        String accessToken,
        String tokenType,
        Instant expiresAt,
        long expiresIn,
        String refreshToken,
        Instant refreshExpiresAt
) {

    @Override
    public String toString() {
        return "LoginResponseDTO[id=" + id + ", identifierType=" + identifierType + ", status=" + status + "]";
    }
}
