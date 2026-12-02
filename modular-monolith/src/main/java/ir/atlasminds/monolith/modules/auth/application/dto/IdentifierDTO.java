package ir.atlasminds.monolith.modules.auth.application.dto;

import ir.atlasminds.monolith.modules.auth.domain.enums.IdentifierTypeEnum;

public interface IdentifierDTO {

    String identifier();

    IdentifierTypeEnum identifierType();
}
