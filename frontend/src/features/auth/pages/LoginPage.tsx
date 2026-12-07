import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { latinDigits } from '@/lib/jalali-date'
import { authApi } from '../api/auth-api'
import { AuthLayout } from '../components/AuthLayout'
import { Field, FormError, FormSuccess, IdentifierFields, PasswordField } from '../components/fields'
import { AuthApiError } from '../lib/errors'
import { validateIdentifier, validatePassword } from '../lib/validation'
import { homeForRoles } from '../guards'
import { useAuth } from '../TokenProvider'
import type { IdentifierType } from '../types'

export function LoginPage() {
  const { login, loginWithOtp } = useAuth()
  const navigate = useNavigate()
  const location = useLocation() as { state?: { from?: { pathname: string; search?: string }; notice?: string } }
  const [mode, setMode] = useState<'PASSWORD' | 'OTP'>('PASSWORD')
  const [otpStep, setOtpStep] = useState<'REQUEST' | 'VERIFY'>('REQUEST')
  const [identifierType, setType] = useState<IdentifierType>('USERNAME')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [mobile, setMobile] = useState('')
  const [code, setCode] = useState('')
  const [errors, setErrors] = useState<{ identifier?: string; password?: string; mobile?: string; code?: string }>({})
  const [formError, setFormError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function onSubmitPassword(e: FormEvent) {
    e.preventDefault()
    const next = { identifier: validateIdentifier(identifier, identifierType), password: validatePassword(password) }
    setErrors(next)
    setFormError(undefined)
    if (next.identifier || next.password) return

    setBusy(true)
    try {
      const user = await login({ identifier: latinDigits(identifier.trim()), identifierType, password })
      const from = location.state?.from
      navigate(from ? `${from.pathname}${from.search ?? ''}` : homeForRoles(user.roles), { replace: true })
    } catch (err) {
      if (err instanceof AuthApiError) {
        setErrors({ identifier: err.fieldMessage('identifier'), password: err.fieldMessage('password') })
        setFormError(err.fieldErrors.length ? undefined : err.message)
      } else {
        setFormError('خطای ناشناخته‌ای رخ داد. لطفاً دوباره تلاش کنید.')
      }
    } finally {
      setBusy(false)
    }
  }

  async function onRequestLoginOtp(e: FormEvent) {
    e.preventDefault()
    const normalizedMobile = latinDigits(mobile.trim())
    if (!/^09\d{9}$/.test(normalizedMobile)) {
      setErrors({ mobile: 'شماره موبایل معتبر وارد کنید (مثلاً ۰۹۱۲۳۴۵۶۷۸۹).' })
      return
    }
    setErrors({})
    setFormError(undefined)
    setNotice(undefined)
    setBusy(true)
    try {
      await authApi.requestLoginOtp(normalizedMobile)
      setMobile(normalizedMobile)
      setOtpStep('VERIFY')
      setNotice('اگر حسابی با این شماره موبایل وجود داشته باشد، کد تأیید ارسال شد.')
    } catch (err) {
      setFormError(err instanceof AuthApiError ? err.message : 'خطای ناشناخته‌ای رخ داد.')
    } finally {
      setBusy(false)
    }
  }

  async function onVerifyLoginOtp(e: FormEvent) {
    e.preventDefault()
    const normalizedCode = latinDigits(code.trim())
    if (!normalizedCode) {
      setErrors({ code: 'کد تأیید پیامکی را وارد کنید.' })
      return
    }
    setErrors({})
    setFormError(undefined)
    setBusy(true)
    try {
      const user = await loginWithOtp(latinDigits(mobile.trim()), normalizedCode)
      const from = location.state?.from
      navigate(from ? `${from.pathname}${from.search ?? ''}` : homeForRoles(user.roles), { replace: true })
    } catch (err) {
      setFormError(err instanceof AuthApiError ? 'کد تأیید نامعتبر یا منقضی شده است.' : 'خطای ناشناخته‌ای رخ داد.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="ورود به حساب"
      description="برای ادامه وارد شوید"
      footer={
        <span>
          حساب ندارید؟{' '}
          <Link to="/register" className="font-medium text-primary hover:underline">
            ثبت‌نام
          </Link>
        </span>
      }
    >
      <div className="mb-4 grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant={mode === 'PASSWORD' ? 'default' : 'outline'}
          onClick={() => {
            setMode('PASSWORD')
            setFormError(undefined)
            setNotice(undefined)
          }}
        >
          ورود با رمز عبور
        </Button>
        <Button
          type="button"
          variant={mode === 'OTP' ? 'default' : 'outline'}
          onClick={() => {
            setMode('OTP')
            setOtpStep('REQUEST')
            setFormError(undefined)
            setNotice(undefined)
          }}
        >
          ورود با کد پیامکی
        </Button>
      </div>

      <FormSuccess>{notice ?? location.state?.notice}</FormSuccess>
      <FormError>{formError}</FormError>

      {mode === 'PASSWORD' ? (
        <form onSubmit={onSubmitPassword} noValidate className="space-y-4">
          <IdentifierFields type={identifierType} onTypeChange={setType} value={identifier} onChange={setIdentifier} error={errors.identifier} />
          <PasswordField label="رمز عبور" value={password} onChange={setPassword} error={errors.password} autoComplete="current-password" />
          <div className="text-end">
            <Link to="/forgot-password" className="text-sm text-primary hover:underline">
              رمز عبور را فراموش کرده‌اید؟
            </Link>
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'در حال ورود…' : 'ورود'}
          </Button>
        </form>
      ) : otpStep === 'REQUEST' ? (
        <form onSubmit={onRequestLoginOtp} noValidate className="space-y-4">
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
        <form onSubmit={onVerifyLoginOtp} noValidate className="space-y-4">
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
            {busy ? 'در حال ورود…' : 'تأیید و ورود'}
          </Button>
          <div className="flex items-center justify-between text-sm">
            <button type="button" className="text-primary hover:underline" disabled={busy} onClick={() => setOtpStep('REQUEST')}>
              تغییر شماره موبایل
            </button>
            <button type="button" className="text-primary hover:underline" disabled={busy} onClick={onRequestLoginOtp}>
              ارسال مجدد کد
            </button>
          </div>
        </form>
      )}
    </AuthLayout>
  )
}
