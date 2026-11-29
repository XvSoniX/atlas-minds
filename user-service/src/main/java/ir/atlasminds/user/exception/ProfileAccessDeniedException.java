package ir.atlasminds.user.exception;

public class ProfileAccessDeniedException extends RuntimeException {

    public ProfileAccessDeniedException(String message) {
        super(message);
    }
}
