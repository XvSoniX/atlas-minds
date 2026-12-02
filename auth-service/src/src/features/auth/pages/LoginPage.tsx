import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { AuthLayout } from '../components/AuthLayout'
import { FormError, FormSuccess, IdentifierFields, PasswordField } from '../components/fields'
import { AuthApiError } from '../lib/errors'
import { validateIdentifier, validatePassword } from '../lib/validation'
import { homeForRoles } from '../guards'
import { useAuth } from '../TokenProvider'
import type { IdentifierType } from '../types'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation() as { state?: { from?: { pathname: string; search?: string }; notice?: string } }
  const [identifierType, setType] = useState<IdentifierType>('EMAIL')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>({})
  const [formError, setFormError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next = { identifier: validateIdentifier(identifier, identifierType), password: validatePassword(password) }
    setErrors(next)
    setFormError(undefined)
    if (next.identifier || next.password) return

    setBusy(true)
    try {
      const user = await login({ identifier: identifier.trim(), identifierType, password })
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
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormSuccess>{location.state?.notice}</FormSuccess>
        <FormError>{formError}</FormError>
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
    </AuthLayout>
  )
}
