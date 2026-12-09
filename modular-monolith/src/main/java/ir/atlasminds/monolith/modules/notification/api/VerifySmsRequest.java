package ir.atlasminds.monolith.modules.notification.api;

import java.util.List;

public record VerifySmsRequest(String mobile, int templateId, List<Parameter> parameters) {
    public record Parameter(String name, String value) {}
}
