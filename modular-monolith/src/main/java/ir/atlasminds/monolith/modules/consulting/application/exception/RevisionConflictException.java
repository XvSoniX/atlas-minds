package ir.atlasminds.monolith.modules.consulting.application.exception;

public class RevisionConflictException extends RuntimeException {
    public RevisionConflictException(String message) {
        super(message);
    }
}
