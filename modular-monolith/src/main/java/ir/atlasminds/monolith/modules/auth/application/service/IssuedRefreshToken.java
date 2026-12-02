package ir.atlasminds.monolith.modules.auth.application.service;

import ir.atlasminds.monolith.modules.auth.persistence.entity.RefreshTokenEntity;

import java.time.Instant;

public record IssuedRefreshToken(String value, Instant expiresAt, RefreshTokenEntity entity) {

    @Override
    public String toString() {
        return "IssuedRefreshToken[expiresAt=" + expiresAt + "]";
    }
}
