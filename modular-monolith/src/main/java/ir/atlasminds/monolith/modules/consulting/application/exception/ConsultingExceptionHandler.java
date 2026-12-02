package ir.atlasminds.monolith.modules.consulting.application.exception;

import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.net.URI;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@RestControllerAdvice(basePackages = "ir.atlasminds.monolith.modules.consulting.web.controller")
public class ConsultingExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ConsultingExceptionHandler.class);
    private static final String CORRELATION_ID_HEADER = "X-Correlation-ID";

    @ExceptionHandler(ResourceNotFoundException.class)
    public ProblemDetail handleNotFound(ResourceNotFoundException ex, HttpServletRequest request) {
        return createProblem(HttpStatus.NOT_FOUND, "Not Found", ex.getMessage(), "NOT_FOUND", request, null);
    }

    @ExceptionHandler(DuplicateResourceException.class)
    public ProblemDetail handleDuplicate(DuplicateResourceException ex, HttpServletRequest request) {
        return createProblem(HttpStatus.CONFLICT, "Conflict", ex.getMessage(), "CONFLICT", request, null);
    }

    @ExceptionHandler(RevisionConflictException.class)
    public ProblemDetail handleRevisionConflict(RevisionConflictException ex, HttpServletRequest request) {
        return createProblem(HttpStatus.CONFLICT, "Conflict", ex.getMessage(), "REVISION_CONFLICT", request, null);
    }

    @ExceptionHandler(BusinessRuleException.class)
    public ProblemDetail handleBusinessRule(BusinessRuleException ex, HttpServletRequest request) {
        return createProblem(HttpStatusCode.valueOf(422), "Unprocessable Content", ex.getMessage(), "BUSINESS_RULE_VIOLATION", request, null);
    }

    @ExceptionHandler(ReportNotSignedException.class)
    public ProblemDetail handleReportNotSigned(ReportNotSignedException ex, HttpServletRequest request) {
        return createProblem(HttpStatus.CONFLICT, "Conflict", ex.getMessage(), "REPORT_NOT_SIGNED", request, null);
    }

    @ExceptionHandler(ReportAccessDeniedException.class)
    public ProblemDetail handleReportAccessDenied(ReportAccessDeniedException ex, HttpServletRequest request) {
        return createProblem(HttpStatus.FORBIDDEN, "Forbidden", ex.getMessage(), "REPORT_ACCESS_DENIED", request, null);
    }

    @ExceptionHandler(TenantAccessDeniedException.class)
    public ProblemDetail handleTenantAccessDenied(TenantAccessDeniedException ex, HttpServletRequest request) {
        return createProblem(HttpStatus.FORBIDDEN, "Forbidden", ex.getMessage(), "ORG_ACCESS_DENIED", request, null);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ProblemDetail handleAccessDenied(AccessDeniedException ex, HttpServletRequest request) {
        return createProblem(HttpStatus.FORBIDDEN, "Forbidden", ex.getMessage() != null ? ex.getMessage() : "Access denied", "FORBIDDEN", request, null);
    }

    @ExceptionHandler(AuthenticationException.class)
    public ProblemDetail handleAuthentication(AuthenticationException ex, HttpServletRequest request) {
        return createProblem(HttpStatus.UNAUTHORIZED, "Unauthorized", ex.getMessage() != null ? ex.getMessage() : "Authentication failed", "UNAUTHORIZED", request, null);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail handleValidation(MethodArgumentNotValidException ex, HttpServletRequest request) {
        Map<String, String> errors = new LinkedHashMap<>();
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            errors.putIfAbsent(error.getField(), error.getDefaultMessage());
        }
        return createProblem(HttpStatus.BAD_REQUEST, "Bad Request", "Validation failed", "VALIDATION_FAILED", request, errors);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ProblemDetail handleTypeMismatch(MethodArgumentTypeMismatchException ex, HttpServletRequest request) {
        return createProblem(HttpStatus.BAD_REQUEST, "Bad Request", "Invalid value for parameter '" + ex.getName() + "'", "INVALID_ARGUMENT", request, null);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ProblemDetail handleUnreadable(HttpMessageNotReadableException ex, HttpServletRequest request) {
        return createProblem(HttpStatus.BAD_REQUEST, "Bad Request", "Malformed JSON request body", "MALFORMED_JSON", request, null);
    }

    @ExceptionHandler(Exception.class)
    public ProblemDetail handleUnexpected(Exception ex, HttpServletRequest request) {
        log.error("Unhandled error processing request uri={}", request.getRequestURI(), ex);
        return createProblem(HttpStatus.INTERNAL_SERVER_ERROR, "Internal Server Error", "An unexpected error occurred", "INTERNAL_SERVER_ERROR", request, null);
    }

    public ProblemDetail create(ConsultingErrorCode errorCode, HttpServletRequest request) {
        return createProblem(errorCode.getStatus(), errorCode.getStatus().getReasonPhrase(), errorCode.getStatus().getReasonPhrase(), errorCode.name(), request, null);
    }

    private ProblemDetail createProblem(
            HttpStatusCode status,
            String title,
            String detail,
            String errorCode,
            HttpServletRequest request,
            Map<String, String> errors
    ) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setType(URI.create("https://api.atlasminds.ir/problems/" + errorCode.toLowerCase().replace('_', '-')));
        problem.setTitle(title);
        problem.setInstance(URI.create(request.getRequestURI()));
        problem.setProperty("isSuccess", false);
        problem.setProperty("errorCode", errorCode);
        problem.setProperty("correlationId", resolveCorrelationId(request));
        if (errors != null && !errors.isEmpty()) {
            problem.setProperty("errors", errors);
        }
        return problem;
    }

    private String resolveCorrelationId(HttpServletRequest request) {
        String mdcId = MDC.get("correlationId");
        if (mdcId != null && !mdcId.isBlank()) {
            return mdcId;
        }
        String headerId = request.getHeader(CORRELATION_ID_HEADER);
        if (headerId != null && !headerId.isBlank()) {
            return headerId;
        }
        return UUID.randomUUID().toString();
    }
}
