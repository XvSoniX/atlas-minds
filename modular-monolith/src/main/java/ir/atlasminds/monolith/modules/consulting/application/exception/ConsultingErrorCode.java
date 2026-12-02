package ir.atlasminds.monolith.modules.consulting.application.exception;

import org.springframework.http.HttpStatus;

public enum ConsultingErrorCode {
    BAD_REQUEST(HttpStatus.BAD_REQUEST, "https://api.atlasminds.ir/problems/bad-request"),
    UNAUTHORIZED(HttpStatus.UNAUTHORIZED, "https://api.atlasminds.ir/problems/unauthorized"),
    FORBIDDEN(HttpStatus.FORBIDDEN, "https://api.atlasminds.ir/problems/forbidden"),
    NOT_FOUND(HttpStatus.NOT_FOUND, "https://api.atlasminds.ir/problems/not-found"),
    CONFLICT(HttpStatus.CONFLICT, "https://api.atlasminds.ir/problems/conflict"),
    REVISION_CONFLICT(HttpStatus.CONFLICT, "https://api.atlasminds.ir/problems/revision-conflict"),
    UNPROCESSABLE_ENTITY(HttpStatus.UNPROCESSABLE_ENTITY, "https://api.atlasminds.ir/problems/unprocessable-entity"),
    INTERNAL_SERVER_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "https://api.atlasminds.ir/problems/internal-server-error");

    private final HttpStatus status;
    private final String type;

    ConsultingErrorCode(HttpStatus status, String type) {
        this.status = status;
        this.type = type;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getType() {
        return type;
    }
}
