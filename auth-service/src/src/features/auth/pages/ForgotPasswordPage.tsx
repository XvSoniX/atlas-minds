import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthLayout } from '../components/AuthLayout'
import { Field, FormError, FormSuccess } from '../components/fields'
import { authApi } from '../api/auth-api'
import { AuthApiError } from '../lib/errors'
import { validateIdentifier } from '../lib/validation'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string>()
  const [formError, setFormError] = useState<string>()
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const v = validateIdentifier(email, 'EMAIL')
    setError(v)
    setFormError(undefined)
    if (v) return
    setBusy(true)
    try {
      await authApi.forgotPassword(email.trim())
      setSent(true) // backend answers 204 whether or not the account exists — show a neutral message
    } catch (err) {
      setFormError(err instanceof AuthApiError ? err.message : 'خطای ناشناخته‌ای رخ داد.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="بازیابی رمز عبور"
      description="ایمیل حساب خود را وارد کنید تا لینک بازنشانی برایتان ارسال شود"
      footer={
        <Link to="/login" className="font-medium text-primary hover:underline">
          بازگشت به ورود
        </Link>
      }
    >
      {sent ? (
        <FormSuccess>اگر حسابی با این ایمیل وجود داشته باشد، لینک بازنشانی رمز عبور برای شما ارسال می‌شود.</FormSuccess>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <FormError>{formError}</FormError>
          <Field label="ایمیل" error={error}>
            {(a11y) => (
              <Input {...a11y} dir="ltr" className="text-start" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            )}
          </Field>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'در حال ارسال…' : 'ارسال لینک بازنشانی'}
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
