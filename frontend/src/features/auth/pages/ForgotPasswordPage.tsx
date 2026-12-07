import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { latinDigits } from '@/lib/jalali-date'
import { AuthLayout } from '../components/AuthLayout'
import { Field, FormError, FormSuccess, PasswordField } from '../components/fields'
import { authApi } from '../api/auth-api'
import { AuthApiError } from '../lib/errors'
import { NEW_PASSWORD_MIN, validatePassword } from '../lib/validation'

export function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<'REQUEST' | 'VERIFY'>('REQUEST')
  const [mobile, setMobile] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ mobile?: string; code?: string; password?: string; confirm?: string }>({})
  const [formError, setFormError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function onRequestOtp(e: FormEvent) {
    e.preventDefault()
    const normalizedMobile = latinDigits(mobile.trim())
    const mobileError = /^09\d{9}$/.test(normalizedMobile)
      ? undefined
      : 'شماره موبایل معتبر وارد کنید (مثلاً ۰۹۱۲۳۴۵۶۷۸۹).'
    setErrors({ mobile: mobileError })
    setFormError(undefined)
    setNotice(undefined)
    if (mobileError) return

    setBusy(true)
    try {
      await authApi.requestOtpReset(normalizedMobile)
      setMobile(normalizedMobile)
      setStep('VERIFY')
      setNotice('اگر حسابی با این شماره موبایل ثبت شده باشد، کد تأیید برای شما ارسال شد.')
    } catch (err) {
      setFormError(err instanceof AuthApiError ? err.message : 'خطای ناشناخته‌ای رخ داد.')
    } finally {
      setBusy(false)
    }
  }

  async function onConfirmReset(e: FormEvent) {
    e.preventDefault()
    const normalizedCode = latinDigits(code.trim())
    const next = {
      code: normalizedCode ? undefined : 'کد تأیید پیامکی را وارد کنید.',
      password: validatePassword(password, { min: NEW_PASSWORD_MIN }),
      confirm: password !== confirm ? 'تکرار رمز عبور با رمز عبور یکسان نیست.' : undefined,
    }
    setErrors(next)
    setFormError(undefined)
    if (next.code || next.password || next.confirm) return

    setBusy(true)
    try {
      await authApi.confirmOtpReset(latinDigits(mobile.trim()), normalizedCode, password)
      navigate('/login', { replace: true, state: { notice: 'رمز عبور شما با موفقیت تغییر یافت. اکنون با رمز جدید وارد شوید.' } })
    } catch (err) {
      setFormError(
        err instanceof AuthApiError
          ? err.errorCode === 'PASSWORD_RESET_FAILED'
            ? 'کد تأیید نامعتبر یا منقضی شده است.'
            : err.message
          : 'خطای ناشناخته‌ای رخ داد.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="بازیابی رمز عبور با کد پیامکی"
      description={
        step === 'REQUEST'
          ? 'شماره موبایل حساب خود را وارد کنید تا کد تأیید ارسال شود'
          : `کد تأیید ارسال‌شده به شماره ${mobile} و رمز عبور جدید را وارد کنید`
      }
      footer={
        <Link to="/login" className="font-medium text-primary hover:underline">
          بازگشت به ورود
        </Link>
      }
    >
      <FormSuccess>{notice}</FormSuccess>
      <FormError>{formError}</FormError>

      {step === 'REQUEST' ? (
        <form onSubmit={onRequestOtp} noValidate className="space-y-4">
          <Field label="شماره موبایل" error={errors.mobile}>
            {(a11y) => (
              <Input
                {...a11y}
                dir="ltr"
                className="text-start"
                type="tel"
                inputMode="tel"
                placeholder="09123456789"
                autoComplete="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
              />
            )}
          </Field>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'در حال ارسال کد…' : 'ارسال کد تأیید'}
          </Button>
        </form>
      ) : (
        <form onSubmit={onConfirmReset} noValidate className="space-y-4">
          <Field label="کد تأیید پیامکی (OTP)" error={errors.code}>
            {(a11y) => (
              <Input
                {...a11y}
                dir="ltr"
                className="text-start"
                type="text"
                inputMode="numeric"
                placeholder="12345"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            )}
          </Field>
          <PasswordField label="رمز عبور جدید" value={password} onChange={setPassword} error={errors.password} autoComplete="new-password" />
          <PasswordField label="تکرار رمز عبور جدید" value={confirm} onChange={setConfirm} error={errors.confirm} autoComplete="new-password" />
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'در حال ذخیره…' : 'تغییر رمز عبور'}
          </Button>
          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              className="text-primary hover:underline"
              disabled={busy}
              onClick={() => {
                setStep('REQUEST')
                setNotice(undefined)
                setFormError(undefined)
              }}
            >
              تغییر شماره موبایل
            </button>
            <button
              type="button"
              className="text-primary hover:underline"
              disabled={busy}
              onClick={onRequestOtp}
            >
              ارسال مجدد کد
            </button>
          </div>
        </form>
      )}
    </AuthLayout>
  )
}
