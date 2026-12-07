import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { latinDigits } from '@/lib/jalali-date'
import { authApi } from '../api/auth-api'
import { AuthLayout } from '../components/AuthLayout'
import { Field, FormError, FormSuccess, PasswordField } from '../components/fields'
import { AuthApiError } from '../lib/errors'
import { NEW_PASSWORD_MIN, validatePassword } from '../lib/validation'
import { homeForRoles } from '../guards'
import { useAuth } from '../TokenProvider'

export function RegisterPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState<'FORM' | 'OTP'>('FORM')
  const [mobile, setMobile] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [code, setCode] = useState('')
  const [errors, setErrors] = useState<{ mobile?: string; password?: string; confirm?: string; code?: string }>({})
  const [formError, setFormError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function onSubmitForm(e: FormEvent) {
    e.preventDefault()
    const normalizedMobile = latinDigits(mobile.trim())
    const next = {
      mobile: /^09\d{9}$/.test(normalizedMobile)
        ? undefined
        : 'شماره موبایل معتبر وارد کنید (مثلاً ۰۹۱۲۳۴۵۶۷۸۹).',
      password: validatePassword(password, { min: NEW_PASSWORD_MIN }),
      confirm: password !== confirm ? 'تکرار رمز عبور با رمز عبور یکسان نیست.' : undefined,
    }
    setErrors(next)
    setFormError(undefined)
    setNotice(undefined)
    if (next.mobile || next.password || next.confirm) return

    setBusy(true)
    try {
      await authApi.register({ identifier: normalizedMobile, identifierType: 'USERNAME', password })
      await authApi.requestRegisterOtp(normalizedMobile)
      setMobile(normalizedMobile)
      setStep('OTP')
      setNotice('کد تأیید پیامکی به شماره موبایل شما ارسال شد.')
    } catch (err) {
      if (err instanceof AuthApiError) {
        const conflict = err.errorCode === 'IDENTIFIER_CONFLICT' ? 'این شماره موبایل قبلاً ثبت شده است.' : undefined
        setErrors({
          mobile: conflict ?? err.fieldMessage('identifier'),
          password: err.fieldMessage('password'),
        })
        setFormError(conflict || err.fieldErrors.length ? undefined : err.message)
      } else {
        setFormError('خطای ناشناخته‌ای رخ داد. لطفاً دوباره تلاش کنید.')
      }
    } finally {
      setBusy(false)
    }
  }

  async function onVerifyOtp(e: FormEvent) {
    e.preventDefault()
    const normalizedMobile = latinDigits(mobile.trim())
    const normalizedCode = latinDigits(code.trim())
    if (!normalizedCode) {
      setErrors({ code: 'کد تأیید پیامکی را وارد کنید.' })
      return
    }
    setErrors({})
    setFormError(undefined)
    setBusy(true)
    try {
      await authApi.verifyRegisterOtp(normalizedMobile, normalizedCode)
      const user = await login({ identifier: normalizedMobile, identifierType: 'USERNAME', password })
      navigate(homeForRoles(user.roles), { replace: true })
    } catch (err) {
      setFormError(err instanceof AuthApiError ? 'کد تأیید نامعتبر یا منقضی شده است.' : 'خطای ناشناخته‌ای رخ داد. لطفاً دوباره تلاش کنید.')
    } finally {
      setBusy(false)
    }
  }

  async function onResendOtp() {
    setFormError(undefined)
    setNotice(undefined)
    setBusy(true)
    try {
      await authApi.requestRegisterOtp(latinDigits(mobile.trim()))
      setNotice('کد تأیید جدید ارسال شد.')
    } catch (err) {
      setFormError(err instanceof AuthApiError ? err.message : 'خطای ناشناخته‌ای رخ داد.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="ساخت حساب جدید"
      description={
        step === 'FORM'
          ? 'با شماره موبایل خود در چند ثانیه ثبت‌نام کنید'
          : `کد تأیید ارسال‌شده به شماره ${mobile} را وارد کنید`
      }
      footer={
        <span>
          حساب دارید؟{' '}
          <Link to="/login" className="font-medium text-primary hover:underline">
            ورود
          </Link>
        </span>
      }
    >
      <FormSuccess>{notice}</FormSuccess>
      <FormError>{formError}</FormError>

      {step === 'FORM' ? (
        <form onSubmit={onSubmitForm} noValidate className="space-y-4">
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
          <PasswordField label="رمز عبور" value={password} onChange={setPassword} error={errors.password} autoComplete="new-password" />
          <PasswordField label="تکرار رمز عبور" value={confirm} onChange={setConfirm} error={errors.confirm} autoComplete="new-password" />
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'در حال ثبت‌نام و ارسال کد…' : 'ثبت‌نام و دریافت کد تأیید'}
          </Button>
        </form>
      ) : (
        <form onSubmit={onVerifyOtp} noValidate className="space-y-4">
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
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'در حال تأیید و ورود…' : 'تأیید شماره و ورود'}
          </Button>
          <div className="text-center text-sm">
            <button type="button" className="text-primary hover:underline" disabled={busy} onClick={onResendOtp}>
              ارسال مجدد کد تأیید
            </button>
          </div>
        </form>
      )}
    </AuthLayout>
  )
}
