package ir.atlasminds.monolith.modules.auth.application.exception;

import jakarta.servlet.http.HttpServletRequest;
import ir.atlasminds.monolith.platform.web.CorrelationIdFilter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.MessageSource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@RestControllerAdvice(basePackages = "ir.atlasminds.monolith.modules.auth.web.controller")
@RequiredArgsConstructor
@Slf4j
public class AuthExceptionHandler {

    static final String CORRELATION_ID = "X-Correlation-ID";

    private final MessageSource messageSource;

    @ExceptionHandler(AuthenticationFailedException.class)
    public ProblemDetail handleAuthenticationFailed(HttpServletRequest request) {
        return problem(AuthErrorCode.AUTHENTICATION_FAILED, request, List.of());
    }

    @ExceptionHandler(DuplicateIdentifierException.class)
    public ProblemDetail handleDuplicateIdentifier(HttpServletRequest request) {
        return problem(AuthErrorCode.IDENTIFIER_CONFLICT, request, List.of());
    }

    @ExceptionHandler(MissingDefaultRoleException.class)
    public ProblemDetail handleMissingDefaultRole(HttpServletRequest request) {
        log.error("Registration failed because ROLE_USER is not present");
        return problem(AuthErrorCode.INTERNAL_SERVER_ERROR, request, List.of());
    }

    @ExceptionHandler({RoleNotFoundException.class, UserNotFoundException.class})
    public ProblemDetail handleNotFound(HttpServletRequest request) {
        return problem(AuthErrorCode.NOT_FOUND, request, List.of());
    }

    @ExceptionHandler(DuplicateRoleException.class)
    public ProblemDetail handleDuplicateRole(HttpServletRequest request) {
        return problem(AuthErrorCode.ROLE_CONFLICT, request, List.of());
    }

    @ExceptionHandler(DuplicateRoleAssignmentException.class)
    public ProblemDetail handleDuplicateRoleAssignment(HttpServletRequest request) {
        return problem(AuthErrorCode.ROLE_ASSIGNMENT_CONFLICT, request, List.of());
    }

    @ExceptionHandler(RoleInUseException.class)
    public ProblemDetail handleRoleInUse(HttpServletRequest request) {
        return problem(AuthErrorCode.ROLE_IN_USE, request, List.of());
    }

    @ExceptionHandler(LastAdminException.class)
    public ProblemDetail handleLastAdmin(HttpServletRequest request) {
        return problem(AuthErrorCode.LAST_ADMIN, request, List.of());
    }

    @ExceptionHandler(PasswordResetFailedException.class)
    public ProblemDetail handlePasswordResetFailed(HttpServletRequest request) {
        return problem(AuthErrorCode.PASSWORD_RESET_FAILED, request, List.of());
    }

    @ExceptionHandler(TooManyRequestsException.class)
    public ProblemDetail handleTooManyRequests(HttpServletRequest request) {
        return problem(AuthErrorCode.TOO_MANY_REQUESTS, request, List.of());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail handleValidation(MethodArgumentNotValidException exception, HttpServletRequest request) {
        List<FieldErrorDetailDTO> errors = exception.getBindingResult().getFieldErrors().stream()
                .map(fieldError -> new FieldErrorDetailDTO(fieldError.getField(), fieldError.getDefaultMessage()))
                .toList();
        return problem(AuthErrorCode.BAD_REQUEST, request, errors);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ProblemDetail handleUnreadableMessage(HttpServletRequest request) {
        return problem(AuthErrorCode.BAD_REQUEST, request, List.of());
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ProblemDetail handleBusinessStatus(ResponseStatusException exception) {
        String reason = exception.getReason() == null ? "" : exception.getReason();
        String detail = switch (reason) {
            case "A valid Iranian mobile number is required" -> "شماره موبایل باید ۱۱ رقم باشد و با ۰۹ شروع شود.";
            case "First and last name are required" -> "نام و نام خانوادگی را وارد و پیش‌نویس را ذخیره کنید.";
            case "Invalid national ID" -> "کد ملی باید دقیقاً ۱۰ رقم باشد؛ آن را بررسی و پیش‌نویس را ذخیره کنید.";
            case "Mobile verification is required" -> "ابتدا شماره موبایل را تأیید کنید.";
            case "Organization name is required" -> "نام مدرسه یا کلینیک را وارد و پیش‌نویس را ذخیره کنید.";
            case "Identity document is required" -> "ابتدا مدرک سمت را ثبت کنید.";
            case "Counselor invitation is required" -> "معرفی مشاور با این شماره تأییدشده در کلینیک تأییدشده یافت نشد؛ از مدیر کلینیک بخواهید شما را معرفی کند.";
            case "Counselor invitation does not match" -> "نام و نام خانوادگی یا اطلاعات معرفی شما با اطلاعات ثبت‌شده توسط کلینیک یا ادمین مطابقت ندارد؛ آن‌ها را یکسان و پیش‌نویس را ذخیره کنید.";
            case "Counselor must select a clinic" -> "کلینیک موردنظر را انتخاب کنید تا درخواست برای تأیید مدیر کلینیک ارسال شود.";
            case "Please wait before requesting another code" -> "برای دریافت دوباره کد، یک دقیقه صبر کنید.";
            case "SMS delivery is not configured" -> "سرویس ارسال پیامک تنظیم نشده است.";
            case "No active code" -> "ابتدا کد تأیید درخواست کنید.";
            case "Code expired or invalid" -> "کد تأیید نادرست است یا اعتبار آن تمام شده است.";
            case "Student must be between 8 and 18 years old" -> "سن فرزند هنگام ثبت باید بین ۸ تا ۱۸ سال باشد.";
            case "Student already exists" -> "دانش‌آموزی با این کد ملی قبلاً ثبت شده است؛ کد ملی را بررسی کنید. برای تغییر مدرسه از فرایند انتقال استفاده کنید.";
            case "Student record is inactive" -> "این کد ملی قبلاً برای دانش‌آموزی ثبت و سپس غیرفعال شده است. کد ملی دانش‌آموز را بررسی کنید؛ برای بررسی یا فعال‌سازی رکورد قبلی با پشتیبانی تماس بگیرید.";
            case "Student has linked records and cannot be permanently deleted" -> "این دانش‌آموز به والد، انتقال یا درخواست تغییر شماره مرتبط است و حذف قطعی آن ممکن نیست. می‌توانید او را غیرفعال کنید.";
            case "Deactivate student before permanent deletion" -> "پیش از حذف قطعی، دانش‌آموز را غیرفعال کنید.";
            case "Student deletion request already pending" -> "برای این دانش‌آموز قبلاً درخواست حذف ثبت شده و در انتظار بررسی است.";
            case "Linked parent mobile cannot be changed directly" -> "شمارهٔ والدِ متصل را نمی‌توان مستقیم ویرایش کرد؛ از فرایند تغییر شماره استفاده کنید.";
            case "Expected Jalali date yyyy/MM/dd", "Invalid Jalali date" -> "تاریخ تولد شمسی معتبر وارد کنید.";
            default -> switch (exception.getStatusCode().value()) {
                case 400 -> "اطلاعات ارسالی معتبر نیست.";
                case 403 -> "اجازه انجام این عملیات را ندارید.";
                case 404 -> "اطلاعات موردنظر پیدا نشد.";
                case 409 -> "عملیات با وضعیت فعلی تعارض دارد.";
                case 429 -> "تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.";
                default -> "انجام عملیات ممکن نشد؛ دوباره تلاش کنید.";
            };
        };
        return ProblemDetail.forStatusAndDetail(exception.getStatusCode(), detail);
    }

    public ProblemDetail create(AuthErrorCode errorCode, HttpServletRequest request) {
        return problem(errorCode, request, List.of());
    }

    private ProblemDetail problem(AuthErrorCode errorCode, HttpServletRequest request, List<FieldErrorDetailDTO> errors) {
        Locale locale = resolveLocale(request);
        String code = errorCode.name();
        ProblemDetail problemDetail = ProblemDetail.forStatusAndDetail(
                errorCode.getStatus(),
                message(errorCode, "detail", locale)
        );
        problemDetail.setType(URI.create(errorCode.getType()));
        problemDetail.setTitle(message(errorCode, "title", locale));
        problemDetail.setInstance(URI.create(request.getRequestURI()));
        problemDetail.setProperty("isSuccess", false);
        problemDetail.setProperty("errorCode", code);
        problemDetail.setProperty("correlationId", correlationId(request));
        if (!errors.isEmpty()) {
            problemDetail.setProperty("errors", errors);
        }
        return problemDetail;
    }

    private String message(AuthErrorCode errorCode, String part, Locale locale) {
        String code = "error." + errorCode.name() + "." + part;
        return messageSource.getMessage(code, null, code, locale);
    }

    private String correlationId(HttpServletRequest request) {
        Object established = request.getAttribute(CorrelationIdFilter.ATTRIBUTE);
        if (established instanceof String id) {
            return id;
        }
        String correlationId = request.getHeader(CORRELATION_ID);
        if (correlationId == null || correlationId.isBlank()) {
            return UUID.randomUUID().toString();
        }
        return correlationId;
    }

    private Locale resolveLocale(HttpServletRequest request) {
        String acceptLanguage = request.getHeader(HttpHeaders.ACCEPT_LANGUAGE);
        if (acceptLanguage == null || acceptLanguage.isBlank()) {
            return Locale.forLanguageTag("fa");
        }
        try {
            List<Locale.LanguageRange> ranges = Locale.LanguageRange.parse(acceptLanguage);
            Locale matched = Locale.lookup(ranges, List.of(Locale.forLanguageTag("fa"), Locale.ENGLISH));
            return matched != null ? matched : Locale.forLanguageTag("fa");
        } catch (IllegalArgumentException exception) {
            return Locale.forLanguageTag("fa");
        }
    }

    public record FieldErrorDetailDTO(String field, String message) {
    }
}
