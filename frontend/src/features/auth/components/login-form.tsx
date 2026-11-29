import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useLocation } from 'react-router'
import { LogIn, AlertCircle, ArrowLeft, GraduationCap } from 'lucide-react'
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

export function LoginForm() {
  const { login, isLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [identifierType, setIdentifierType] = useState<IdentifierType>('USERNAME')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const fromLocation = (location.state as { from?: { pathname?: string } })?.from?.pathname || '/'

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    const trimmedIdentifier = identifier.trim()
    if (!trimmedIdentifier) {
      setErrorMessage('لطفاً نام کاربری یا ایمیل خود را وارد نمایید.')
      return
    }

    if (!password) {
      setErrorMessage('لطفاً رمز عبور را وارد نمایید.')
      return
    }

    try {
      await login({
        identifier: trimmedIdentifier,
        identifierType,
        password,
      })
      navigate(fromLocation, { replace: true })
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401 || err.code === 'AUTHENTICATION_FAILED') {
          setErrorMessage('نام کاربری یا رمز عبور اشتباه است.')
        } else {
          setErrorMessage(err.message || 'خطا در ارتباط با سرور احراز هویت.')
        }
      } else {
        setErrorMessage('خطای نامشخصی رخ داده است.')
      }
    }
  }

  // Auto-detect identifier type if user enters @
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
          ورود به AtlasMinds
        </CardTitle>
        <CardDescription className="text-xs text-muted-foreground">
          سامانه یکپارچه سنجش و استعدادیابی فناوری اطلاعات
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

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground" htmlFor="auth-identifier">
              نام کاربری یا ایمیل
            </label>
            <Input
              id="auth-identifier"
              type="text"
              autoComplete="username"
              placeholder="مثال: student_it یا user@school.ir"
              value={identifier}
              onChange={(e) => handleIdentifierChange(e.target.value)}
              disabled={isLoading}
              className="h-10 rounded-xl border-border-subtle bg-surface-subtle"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-foreground" htmlFor="auth-password">
                رمز عبور
              </label>
              <span className="text-[11px] text-brand hover:underline cursor-pointer">
                فراموشی رمز؟
              </span>
            </div>
            <Input
              id="auth-password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading}
              className="h-10 rounded-xl border-border-subtle bg-surface-subtle"
            />
          </div>
        </CardContent>

        <CardFooter className="flex flex-col gap-3 pt-2">
          <Button
            type="submit"
            className="w-full h-10 rounded-xl font-medium shadow-sm shadow-brand/25"
            disabled={isLoading}
          >
            <LogIn className="size-4" />
            <span>{isLoading ? 'در حال ورود...' : 'ورود به حساب کاربری'}</span>
          </Button>

          <div className="text-center text-xs">
            <Link to="/forgot-password" className="font-semibold text-brand hover:underline">
              رمز را فراموش کرده‌ام
            </Link>
          </div>
          <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <span>حساب کاربری ندارید؟</span>
            <Link
              to="/register"
              className="inline-flex items-center gap-0.5 font-semibold text-brand hover:underline"
            >
              <span>ثبت‌نام جدید</span>
              <ArrowLeft className="size-3" />
            </Link>
          </div>
        </CardFooter>
      </form>
    </Card>
  )
}
