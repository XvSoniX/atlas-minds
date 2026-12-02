package ir.atlasminds.monolith.modules.user.application.exception;

public class ProfileAccessDeniedException extends RuntimeException {

    public ProfileAccessDeniedException(String message) {
        super(message);
    }
}
