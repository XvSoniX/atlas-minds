package ir.atlasminds.auth.dto;

import ir.atlasminds.auth.domain.enums.IdentifierTypeEnum;

public interface IdentifierDTO {

    String identifier();

    IdentifierTypeEnum identifierType();
}
