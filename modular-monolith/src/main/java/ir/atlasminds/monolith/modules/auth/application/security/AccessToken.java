package ir.atlasminds.monolith.modules.auth.application.security;

import java.time.Instant;

public record AccessToken(
        String value,
        Instant expiresAt,
        long expiresInSeconds
) {
}
