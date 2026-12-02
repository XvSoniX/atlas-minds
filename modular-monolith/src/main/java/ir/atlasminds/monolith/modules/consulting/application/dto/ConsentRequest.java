package ir.atlasminds.monolith.modules.consulting.application.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record ConsentRequest(
        @NotNull(message = "Accepted flag is required")
        Boolean accepted,

        @NotBlank(message = "Consent version is required")
        String consentVersion,

        String clientIp,
        Boolean revoke
) {
}
