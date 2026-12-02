export interface FieldError {
  field: string
  message: string
}

const FALLBACK_MESSAGES: Record<string, string> = {
  BAD_REQUEST: 'اطلاعات واردشده معتبر نیست.',
  AUTHENTICATION_FAILED: 'شناسه یا رمز عبور نادرست است.',
  UNAUTHORIZED: 'برای ادامه باید وارد شوید.',
  FORBIDDEN: 'اجازه انجام این عملیات را ندارید.',
  IDENTIFIER_CONFLICT: 'این شناسه قبلاً ثبت شده است.',
  PASSWORD_RESET_FAILED: 'لینک بازنشانی نامعتبر است یا مهلت آن تمام شده است.',
  TOO_MANY_REQUESTS: 'تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.',
  INTERNAL_SERVER_ERROR: 'خطای داخلی سرور. لطفاً دوباره تلاش کنید.',
  NETWORK: 'ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کنید.',
}

export class AuthApiError extends Error {
  readonly status: number
  readonly errorCode: string
  readonly fieldErrors: FieldError[]
  readonly correlationId?: string

  constructor(init: {
    status: number
    errorCode: string
    message?: string
    fieldErrors?: FieldError[]
    correlationId?: string
  }) {
    super(init.message || FALLBACK_MESSAGES[init.errorCode] || FALLBACK_MESSAGES.INTERNAL_SERVER_ERROR)
    this.name = 'AuthApiError'
    this.status = init.status
    this.errorCode = init.errorCode
    this.fieldErrors = init.fieldErrors ?? []
    this.correlationId = init.correlationId
  }

  /** Message for a specific form field, if the backend reported one. */
  fieldMessage(field: string): string | undefined {
    return this.fieldErrors.find((e) => e.field === field)?.message
  }
}

export function networkError(): AuthApiError {
  return new AuthApiError({ status: 0, errorCode: 'NETWORK' })
}

/** Parses an `application/problem+json` (RFC 9457) body produced by auth-service / gateway. */
export async function parseProblem(response: Response): Promise<AuthApiError> {
  let body: Record<string, unknown> = {}
  try {
    body = (await response.json()) as Record<string, unknown>
  } catch {
    /* non-JSON error body */
  }
  const errorCode =
    typeof body.errorCode === 'string'
      ? body.errorCode
      : response.status === 401
        ? 'UNAUTHORIZED'
        : response.status === 429
          ? 'TOO_MANY_REQUESTS'
          : 'INTERNAL_SERVER_ERROR'
  const rawErrors = Array.isArray(body.errors) ? (body.errors as FieldError[]) : []
  return new AuthApiError({
    status: response.status,
    errorCode,
    message: typeof body.detail === 'string' ? body.detail : undefined,
    fieldErrors: rawErrors.filter((e) => typeof e?.field === 'string'),
    correlationId: typeof body.correlationId === 'string' ? body.correlationId : undefined,
  })
}
