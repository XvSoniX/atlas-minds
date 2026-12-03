import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { AuthLayout } from '../components/AuthLayout'
import { FormError, PasswordField } from '../components/fields'
import { authApi } from '../api/auth-api'
import { AuthApiError } from '../lib/errors'
import { NEW_PASSWORD_MIN, validatePassword } from '../lib/validation'

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({})
  const [formError, setFormError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next = {
      password: validatePassword(password, { min: NEW_PASSWORD_MIN }),
      confirm: password !== confirm ? 'تکرار رمز عبور با رمز عبور یکسان نیست.' : undefined,
    }
    setErrors(next)
    setFormError(undefined)
    if (next.password || next.confirm) return
    setBusy(true)
    try {
      await authApi.resetPassword(token, password)
      // all refresh tokens were revoked server-side; send the user to sign in again
      navigate('/login', { replace: true, state: { notice: 'رمز عبور تغییر کرد. با رمز جدید وارد شوید.' } })
    } catch (err) {
      setFormError(err instanceof AuthApiError ? err.message : 'خطای ناشناخته‌ای رخ داد.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="تعیین رمز عبور جدید"
      footer={
        <Link to="/forgot-password" className="font-medium text-primary hover:underline">
          درخواست لینک جدید
        </Link>
      }
    >
      {!token ? (
        <FormError>لینک بازنشانی نامعتبر است. لطفاً لینک جدیدی درخواست کنید.</FormError>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <FormError>{formError}</FormError>
          <PasswordField label="رمز عبور جدید" value={password} onChange={setPassword} error={errors.password} autoComplete="new-password" />
          <PasswordField label="تکرار رمز عبور جدید" value={confirm} onChange={setConfirm} error={errors.confirm} autoComplete="new-password" />
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'در حال ذخیره…' : 'ذخیره رمز عبور'}
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
