package ir.atlasminds.monolith.modules.consulting.application.service;

import ir.atlasminds.monolith.modules.consulting.application.exception.BusinessRuleException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.Locale;
import java.util.Set;
import java.util.UUID;

final class ReportPayloadGuard {

    private static final JsonMapper MAPPER = JsonMapper.builder().build();

    private static final Set<String> FORBIDDEN_KEYS = Set.of(
            "name",
            "studentname",
            "childname",
            "firstname",
            "lastname",
            "fullname",
            "school",
            "schoolname",
            "diagnosis",
            "diagnostic",
            "iq",
            "نام",
            "مدرسه",
            "تشخیص"
    );

    private ReportPayloadGuard() {
    }

    static void rejectIdentityFields(String rawJson) {
        walk(parseObjectOrArray(rawJson));
    }

    static String prepareReportPayload(String rawJson, UUID pseudonymId) {
        JsonNode node = parseObjectOrArray(rawJson);
        if (!node.isObject()) {
            throw new BusinessRuleException("Report payload must be a JSON object");
        }
        walk(node);
        ((ObjectNode) node).put("pseudonym_id", pseudonymId.toString());
        return MAPPER.writeValueAsString(node);
    }

    private static JsonNode parseObjectOrArray(String rawJson) {
        try {
            JsonNode node = MAPPER.readTree(rawJson);
            if (node == null || node.isNull() || (!node.isObject() && !node.isArray())) {
                throw new BusinessRuleException("Payload must be a JSON object");
            }
            return node;
        } catch (BusinessRuleException ex) {
            throw ex;
        } catch (RuntimeException ex) {
            throw new BusinessRuleException("Payload must be valid JSON");
        }
    }

    private static void walk(JsonNode node) {
        if (node.isObject()) {
            for (var field : node.properties()) {
                if (FORBIDDEN_KEYS.contains(field.getKey().toLowerCase(Locale.ROOT))) {
                    throw new BusinessRuleException(
                            "Payload must not include name, school, or diagnosis"
                    );
                }
                walk(field.getValue());
            }
            return;
        }
        if (node.isArray()) {
            for (int i = 0; i < node.size(); i++) {
                walk(node.get(i));
            }
        }
    }
}
