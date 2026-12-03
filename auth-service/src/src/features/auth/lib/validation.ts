import type { IdentifierType } from '../types'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateIdentifier(value: string, type: IdentifierType): string | undefined {
  const v = value.trim()
  if (!v) return 'شناسه الزامی است.'
  if (v.length > 255) return 'شناسه نباید بیشتر از ۲۵۵ نویسه باشد.'
  if (type === 'EMAIL' && !EMAIL.test(v)) return 'ایمیل واردشده معتبر نیست.'
  if (type === 'USERNAME' && /\s/.test(v)) return 'نام کاربری نباید فاصله داشته باشد.'
  return undefined
}

export function validatePassword(value: string, opts: { min?: number } = {}): string | undefined {
  if (!value) return 'رمز عبور الزامی است.'
  if (value.length > 128) return 'رمز عبور نباید بیشتر از ۱۲۸ نویسه باشد.'
  if (opts.min && value.length < opts.min) return `رمز عبور باید حداقل ${opts.min.toLocaleString('fa')} نویسه باشد.`
  return undefined
}

/** Client-side minimum for NEW passwords. The backend only enforces max 128 — align with product. */
export const NEW_PASSWORD_MIN = 8
