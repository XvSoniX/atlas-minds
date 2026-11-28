package ir.atlasminds.consulting.exception;

public class RevisionConflictException extends RuntimeException {
    public RevisionConflictException(String message) {
        super(message);
    }
}
