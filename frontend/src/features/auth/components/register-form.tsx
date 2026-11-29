import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { UserPlus, AlertCircle, ArrowLeft, GraduationCap, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ApiError } from '@/services/api'
import { useAuth } from '../hooks/use-auth'
import type { IdentifierType } from '../types/auth.types'

export function RegisterForm() {
  const { register, isLoading } = useAuth()
  const navigate = useNavigate()

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [identifierType, setIdentifierType] = useState<IdentifierType>('USERNAME')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)
    setSuccessMessage(null)

    const trimmedIdentifier = identifier.trim()
    if (!trimmedIdentifier) {
      setErrorMessage('لطفاً نام کاربری یا ایمیل خود را وارد نمایید.')
      return
    }

    if (password.length < 6) {
      setErrorMessage('رمز عبور باید حداقل ۶ کاراکتر باشد.')
      return
    }

    if (password !== confirmPassword) {
      setErrorMessage('رمز عبور و تکرار آن یکسان نیستند.')
      return
    }

    try {
      const response = await register({
        identifier: trimmedIdentifier,
        identifierType,
        password,
      })

      if (response.status === 'PENDING_VERIFICATION') {
        setSuccessMessage('ثبت‌نام با موفقیت انجام شد. می‌توانید وارد شوید.')
      } else {
        setSuccessMessage('حساب کاربری شما فعال شد. در حال انتقال به صفحه ورود...')
      }

      setTimeout(() => {
        navigate('/login')
      }, 1500)
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409 || err.code === 'IDENTIFIER_CONFLICT') {
          setErrorMessage('این نام کاربری یا ایمیل قبلاً در سامانه ثبت شده است.')
        } else {
          setErrorMessage(err.message || 'خطا در انجام ثبت‌نام.')
        }
      } else {
        setErrorMessage('خطای نامشخصی رخ داده است.')
      }
    }
  }

  const handleIdentifierChange = (value: string) => {
    setIdentifier(value)
    if (value.includes('@')) {
      setIdentifierType('EMAIL')
    } else {
      setIdentifierType('USERNAME')
    }
  }

  return (
    <Card className="w-full max-w-[28rem] rounded-3xl border-border-subtle bg-card shadow-sm">
      <CardHeader className="space-y-2 text-center">
        <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-2xl bg-brand text-brand-foreground shadow-sm shadow-brand/20">
          <GraduationCap className="size-7" />
        </div>
        <CardTitle className="text-xl font-bold tracking-tight text-foreground">
          ثبت‌نام در AtlasMinds
        </CardTitle>
        <CardDescription className="text-xs text-muted-foreground">
          ایجاد حساب کاربری جهت ورود به ارزیابی‌های شناختی
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          {errorMessage && (
            <div className="flex items-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
              <AlertCircle className="size-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground" htmlFor="register-identifier">
              نام کاربری یا ایمیل
            </label>
            <Input
              id="register-identifier"
              type="text"
              autoComplete="username"
              placeholder="مثال: student_it یا student@domain.ir"
              value={identifier}
              onChange={(e) => handleIdentifierChange(e.target.value)}
              disabled={isLoading || Boolean(successMessage)}
              className="h-10 rounded-xl border-border-subtle bg-surface-subtle"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground" htmlFor="register-password">
              رمز عبور (حداقل ۶ کاراکتر)
            </label>
            <Input
              id="register-password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading || Boolean(successMessage)}
              className="h-10 rounded-xl border-border-subtle bg-surface-subtle"
            />
          </div>

          <div className="space-y-1.5">
            <label
              className="text-xs font-semibold text-foreground"
              htmlFor="register-confirm-password"
            >
              تکرار رمز عبور
            </label>
            <Input
              id="register-confirm-password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={isLoading || Boolean(successMessage)}
              className="h-10 rounded-xl border-border-subtle bg-surface-subtle"
            />
          </div>
        </CardContent>

        <CardFooter className="flex flex-col gap-3 pt-2">
          <Button
            type="submit"
            className="w-full h-10 rounded-xl font-medium shadow-sm shadow-brand/25"
            disabled={isLoading || Boolean(successMessage)}
          >
            <UserPlus className="size-4" />
            <span>{isLoading ? 'در حال ثبت‌نام...' : 'ثبت حساب کاربری'}</span>
          </Button>

          <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <span>قبلاً ثبت‌نام کرده‌اید؟</span>
            <Link
              to="/login"
              className="inline-flex items-center gap-0.5 font-semibold text-brand hover:underline"
            >
              <span>ورود به حساب</span>
              <ArrowLeft className="size-3" />
            </Link>
          </div>
        </CardFooter>
      </form>
    </Card>
  )
}
