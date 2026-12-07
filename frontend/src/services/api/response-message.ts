const statusMessages: Record<number, string> = {
  400: 'اطلاعات ارسالی معتبر نیست.',
  401: 'برای ادامه دوباره وارد حساب شوید.',
  403: 'اجازه انجام این عملیات را ندارید.',
  404: 'اطلاعات موردنظر پیدا نشد.',
  409: 'اطلاعات با وضعیت فعلی تعارض دارد؛ دوباره بررسی کنید.',
  422: 'اطلاعات واردشده معتبر نیست.',
  429: 'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.',
}

const exactTranslations: Record<string, string> = {
  'Discount is invalid or expired': 'کد تخفیف نامعتبر یا منقضی شده است.',
  'Discount usage limit reached': 'سقف تعداد استفاده از این کد تخفیف تکمیل شده است.',
  'Discount is invalid, expired, or belongs to another school': 'کد تخفیف نامعتبر، منقضی یا متعلق به مدرسه دیگری است.',
  'Discount does not belong to this individual': 'این کد تخفیف با کد ملی دانش‌آموز یا شماره موبایل والد مطابقت ندارد.',
  'Unsupported discount scope': 'نوع کد تخفیف پشتیبانی نمی‌شود.',
  'Student has already used this discount': 'این دانش‌آموز قبلاً از این کد تخفیف استفاده کرده است.',
  'Student school changed; create a new payment': 'مدرسه دانش‌آموز تغییر کرده است؛ لطفاً پرداخت جدیدی ایجاد کنید.',
  'Discount already used': 'این کد تخفیف قبلاً استفاده شده است.',
  'Discount code already exists': 'این کد تخفیف قبلاً ثبت شده است.',
  'Discount not found': 'کد تخفیف پیدا نشد.',
  'School must exist and be approved': 'مدرسه انتخاب‌شده باید ثبت و تأیید شده باشد.',
  'Student is inactive': 'حساب دانش‌آموز غیرفعال است.',
  "No assessment is available for this child's age": 'برای رده سنی این فرزند آزمونی تعریف نشده است.',
  "No approved questions are available for this child's age": 'سؤال تأییدشده‌ای برای رده سنی این فرزند موجود نیست.',
  'Assessment price has not been configured': 'قیمت آزمون هنوز توسط مدیر سامانه تنظیم نشده است.',
  'Payment not found': 'اطلاعات پرداخت پیدا نشد.',
  'Mock payment gateway is disabled': 'درگاه پرداخت آزمایشی غیرفعال است.',
  'Payment is already finalized': 'این پرداخت قبلاً نهایی شده است.',
  'Payment is not available for a new assessment': 'این پرداخت برای شروع آزمون جدید قابل استفاده نیست.',
  'Assessment profile is not available': 'پروفایل آزمون در دسترس نیست.',
  'Missing Authorization header': 'نشست کاربری شما نامعتبر است؛ لطفاً دوباره وارد شوید.',
  'Identity service unavailable': 'سرویس احراز هویت در دسترس نیست؛ کمی بعد تلاش کنید.',
  'Identity service request failed': 'ارتباط با سرویس احراز هویت ناموفق بود.',
  'Invalid identity service response': 'پاسخ نامعتبری از سرویس احراز هویت دریافت شد.',
  'Access denied or resource not found': 'دسترسی مجاز نیست یا اطلاعات موردنظر پیدا نشد.',
  'Child not found': 'مشخصات فرزند پیدا نشد.',
  'Assessment not found': 'آزمون موردنظر پیدا نشد.',
  'An approved clinical role is required': 'برای این بخش داشتن نقش بالینی تأییدشده الزامی است.',
  'An active clinic membership is required': 'برای این بخش عضویت فعال در کلینیک الزامی است.',
  'Internal server error': 'خطای داخلی سرور؛ لطفاً دوباره تلاش کنید.',
  'Deactivate student before permanent deletion': 'برای حذف دائمی دانش‌آموز ابتدا آن را غیرفعال کنید.',
  'Linked parent mobile cannot be changed directly': 'شماره موبایل والد متصل‌شده به دانش‌آموز مستقیماً قابل تغییر نیست.',
  'Invalid national ID or parent mobile': 'کد ملی یا شماره موبایل والد معتبر نیست.',
  'Student already exists': 'دانش‌آموزی با این کد ملی قبلاً ثبت شده است.',
  'Student not found': 'دانش‌آموز پیدا نشد.',
  'Organization not found': 'مرکز موردنظر پیدا نشد.',
  'Application not found': 'درخواست موردنظر پیدا نشد.',
  'Review reason required': 'وارد کردن دلیل بررسی الزامی است.',
  'Review reason is required': 'وارد کردن دلیل بررسی الزامی است.',
}

const patternTranslations: Array<[RegExp, string]> = [
  [/Expiry must include a timezone and be in the future/i, 'تاریخ انقضای کد تخفیف باید در آینده باشد.'],
  [/Expiry must include a timezone/i, 'فرمت زمان انقضای کد تخفیف معتبر نیست.'],
  [/school_id is required for SCHOOL discounts/i, 'برای تخفیف مدرسه‌ای انتخاب مدرسه الزامی است.'],
  [/target_national_id or target_mobile is required/i, 'برای تخفیف فردی وارد کردن کد ملی دانش‌آموز یا موبایل والد الزامی است.'],
  [/String should match pattern/i, 'فرمت کد تخفیف معتبر نیست (فقط حروف انگلیسی، عدد، - و _ مجاز است).'],
]

function localizeMessage(raw: string, status: number): string {
  const trimmed = raw.trim()
  if (!trimmed) return statusMessages[status] ?? 'خطایی رخ داد؛ لطفاً دوباره تلاش کنید.'
  if (exactTranslations[trimmed]) return exactTranslations[trimmed]
  for (const [pattern, fa] of patternTranslations) {
    if (pattern.test(trimmed)) return fa
  }
  if (/[\u0600-\u06FF]/.test(trimmed)) return trimmed
  return statusMessages[status] ?? (status >= 500 ? 'خطای سرور؛ لطفاً دوباره تلاش کنید.' : 'خطا در پردازش درخواست؛ لطفاً اطلاعات را بررسی کنید.')
}

export async function responseMessage(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null)
  if (body && typeof body === 'object') {
    const problem = body as Record<string, unknown>
    for (const key of ['detail', 'message', 'title']) {
      const value = problem[key]
      if (typeof value === 'string' && value.trim()) return localizeMessage(value, response.status)
    }
    if (Array.isArray(problem.detail)) {
      const details = problem.detail.map((item: unknown) => {
        if (!item || typeof item !== 'object') return ''
        const message = (item as Record<string, unknown>).msg
        return typeof message === 'string' ? localizeMessage(message, response.status) : ''
      }).filter(Boolean)
      if (details.length) return details.join('؛ ')
    }
  }
  return statusMessages[response.status] ?? (response.status >= 500 ? 'خطای سرور؛ لطفاً دوباره تلاش کنید.' : `خطا در ارتباط با سرور (${response.status})`)
}
