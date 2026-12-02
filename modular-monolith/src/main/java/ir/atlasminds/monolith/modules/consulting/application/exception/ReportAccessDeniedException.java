package ir.atlasminds.monolith.modules.consulting.application.exception;

public class ReportAccessDeniedException extends RuntimeException {

    public ReportAccessDeniedException(String message) {
        super(message);
    }
}
