package ir.atlasminds.admin.audit.query;

import ir.atlasminds.admin.audit.domain.AuditAction;
import ir.atlasminds.admin.audit.domain.AuditResult;
import ir.atlasminds.admin.audit.domain.AuditTargetType;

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
