import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { AuthLayout } from '../components/AuthLayout'
import { FormError, IdentifierFields, PasswordField } from '../components/fields'
import { AuthApiError } from '../lib/errors'
import { NEW_PASSWORD_MIN, validateIdentifier, validatePassword } from '../lib/validation'
import { homeForRoles } from '../guards'
import { useAuth } from '../TokenProvider'
import type { IdentifierType } from '../types'

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [identifierType, setType] = useState<IdentifierType>('EMAIL')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ identifier?: string; password?: string; confirm?: string }>({})
  const [formError, setFormError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next = {
      identifier: validateIdentifier(identifier, identifierType),
      password: validatePassword(password, { min: NEW_PASSWORD_MIN }),
      confirm: password !== confirm ? 'تکرار رمز عبور با رمز عبور یکسان نیست.' : undefined,
    }
    setErrors(next)
    setFormError(undefined)
    if (next.identifier || next.password || next.confirm) return

    setBusy(true)
    try {
      const user = await register({ identifier: identifier.trim(), identifierType, password })
      navigate(homeForRoles(user.roles), { replace: true })
    } catch (err) {
      if (err instanceof AuthApiError) {
        // 409 IDENTIFIER_CONFLICT → show on the identifier field
        const conflict = err.errorCode === 'IDENTIFIER_CONFLICT' ? err.message : undefined
        setErrors({
          identifier: conflict ?? err.fieldMessage('identifier'),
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
      description="در چند ثانیه ثبت‌نام کنید"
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
        <IdentifierFields type={identifierType} onTypeChange={setType} value={identifier} onChange={setIdentifier} error={errors.identifier} />
        <PasswordField label="رمز عبور" value={password} onChange={setPassword} error={errors.password} autoComplete="new-password" />
        <PasswordField label="تکرار رمز عبور" value={confirm} onChange={setConfirm} error={errors.confirm} autoComplete="new-password" />
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'در حال ساخت حساب…' : 'ثبت‌نام'}
        </Button>
      </form>
    </AuthLayout>
  )
}
