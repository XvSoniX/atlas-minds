import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { latinDigits } from '@/lib/jalali-date'
import { AuthLayout } from '../components/AuthLayout'
import { Field, FormError, PasswordField } from '../components/fields'
import { AuthApiError } from '../lib/errors'
import { NEW_PASSWORD_MIN, validatePassword } from '../lib/validation'
import { homeForRoles } from '../guards'
import { useAuth } from '../TokenProvider'

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [mobile, setMobile] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ mobile?: string; password?: string; confirm?: string }>({})
  const [formError, setFormError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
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
    if (next.mobile || next.password || next.confirm) return

    setBusy(true)
    try {
      const user = await register({ identifier: normalizedMobile, identifierType: 'USERNAME', password })
      navigate(homeForRoles(user.roles), { replace: true })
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

  return (
    <AuthLayout
      title="ساخت حساب جدید"
      description="با شماره موبایل خود در چند ثانیه ثبت‌نام کنید"
      footer={
        <span>
          حساب دارید؟{' '}
          <Link to="/login" className="font-medium text-primary hover:underline">
            ورود
          </Link>
        </span>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormError>{formError}</FormError>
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
          {busy ? 'در حال ساخت حساب…' : 'ثبت‌نام'}
        </Button>
      </form>
    </AuthLayout>
  )
}
