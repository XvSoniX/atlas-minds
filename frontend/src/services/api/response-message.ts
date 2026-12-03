const statusMessages: Record<number, string> = {
  400: 'اطلاعات ارسالی معتبر نیست.',
  401: 'برای ادامه دوباره وارد حساب شوید.',
  403: 'اجازه انجام این عملیات را ندارید.',
  404: 'اطلاعات موردنظر پیدا نشد.',
  409: 'اطلاعات با وضعیت فعلی تعارض دارد؛ دوباره بررسی کنید.',
  422: 'اطلاعات واردشده معتبر نیست.',
  429: 'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.',
}

export async function responseMessage(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null)
  if (body && typeof body === 'object') {
    const problem = body as Record<string, unknown>
    for (const key of ['detail', 'message', 'title']) {
      const value = problem[key]
      if (typeof value === 'string' && value.trim()) return value
    }
    if (Array.isArray(problem.detail)) {
      const details = problem.detail.map((item: unknown) => {
        if (!item || typeof item !== 'object') return ''
        const message = (item as Record<string, unknown>).msg
        return typeof message === 'string' ? message : ''
      }).filter(Boolean)
      if (details.length) return details.join('؛ ')
    }
  }
  return statusMessages[response.status] ?? (response.status >= 500 ? 'خطای سرور؛ لطفاً دوباره تلاش کنید.' : `خطا در ارتباط با سرور (${response.status})`)
}
