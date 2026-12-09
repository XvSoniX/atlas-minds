package ir.atlasminds.monolith.modules.notification.api;

import java.math.BigDecimal;

public record VerifySmsResponse(int status, String message, Data data) {
    public record Data(long messageId, BigDecimal cost) {}
}
