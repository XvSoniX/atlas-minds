package ir.atlasminds.monolith.modules.admin.application.query;

import ir.atlasminds.monolith.modules.admin.domain.AuditAction;
import ir.atlasminds.monolith.modules.admin.domain.AuditResult;
import ir.atlasminds.monolith.modules.admin.domain.AuditTargetType;

import java.time.Instant;
import java.util.UUID;

public record AuditLogFilter(
        UUID administratorId,
        AuditAction action,
        AuditTargetType targetType,
        UUID targetId,
        AuditResult result,
        Instant from,
        Instant to,
        int page,
        int size
) {
}
