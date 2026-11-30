import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { BrainCircuit, ShieldCheck, UserCheck, AlertCircle, ArrowLeft } from 'lucide-react'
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
import { useAuth } from '@/features/auth'
import { useProfile } from '@/features/profile'
import { ApiError, apiClient, apiRequest } from '@/services/api'

interface StudentExamineeGate {
  id: string
  activeConsent: boolean
}

type ExamineeGateState =
  | { status: 'anonymous' }
  | { status: 'loading' }
  | { status: 'ready'; activeConsent: boolean }
  | { status: 'missing' }
  | { status: 'error' }

export interface AssessmentOnboardingProps {
  isSubmitting: boolean
  onStart: (params: { age: number; profileCode: string }) => void
}

export function AssessmentOnboarding({ isSubmitting, onStart }: AssessmentOnboardingProps) {
  const { isAuthenticated } = useAuth()
  const { profile, ageYears, isComplete, isLoading: isProfileLoading } = useProfile()

  const [manualAge, setManualAge] = useState<string>('14')
  const [profileCode] = useState<string>('TECHNICAL_TALENT_V1')
  const [parentalConsent, setParentalConsent] = useState<boolean>(false)
  const [validationError, setValidationError] = useState<string | null>(null)
  const gateKey = isAuthenticated ? 'authenticated' : 'anonymous'
  const [fetchedGate, setFetchedGate] = useState<{ key: string; state: ExamineeGateState }>({
    key: 'anonymous',
    state: { status: 'anonymous' },
  })
  const examineeGate: ExamineeGateState =
    fetchedGate.key === gateKey
      ? fetchedGate.state
      : isAuthenticated
        ? { status: 'loading' }
        : { status: 'anonymous' }

  useEffect(() => {
    if (!isAuthenticated) return
    let cancelled = false
    apiRequest<StudentExamineeGate>(apiClient, {
      method: 'GET',
      url: '/v1/consulting/me/examinee',
    })
      .then((body) => {
        if (!cancelled) {
          setFetchedGate({
            key: 'authenticated',
            state: { status: 'ready', activeConsent: Boolean(body.activeConsent) },
          })
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 404) {
          setFetchedGate({ key: 'authenticated', state: { status: 'missing' } })
          return
        }
        setFetchedGate({ key: 'authenticated', state: { status: 'error' } })
      })
    return () => {
      cancelled = true
    }
  }, [isAuthenticated])

  const examineeLoading = examineeGate.status === 'loading'
  const serverConsentReady = examineeGate.status === 'ready' && examineeGate.activeConsent
  const startBlocked = !isAuthenticated || !serverConsentReady || !parentalConsent

  // Use profile age if authenticated and profile is complete, otherwise use input age
  const effectiveAge = isAuthenticated && isComplete && ageYears > 0 ? ageYears : Number(manualAge)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!Number.isInteger(effectiveAge) || effectiveAge < 8 || effectiveAge > 18) {
      setValidationError('سن دانش‌آموز جهت شرکت در ارزیابی باید بین ۸ تا ۱۸ سال باشد.')
      return
    }
    if (!isAuthenticated) {
      setValidationError('برای شروع آزمون باید با حساب دانش‌آموز وارد شده باشید.')
      return
    }
    if (examineeGate.status === 'loading') {
      return
    }
    if (examineeGate.status === 'missing') {
      setValidationError('پروندهٔ مشاور برای این دانش‌آموز پیدا نشد. شناسهٔ احراز باید روی مراجع ثبت شده باشد.')
      return
    }
    if (examineeGate.status !== 'ready' || !examineeGate.activeConsent) {
      setValidationError('رضایت فعال والد روی پروندهٔ مشاور ثبت نشده است. بدون آن آزمون شروع نمی‌شود.')
      return
    }
    if (!parentalConsent) {
      setValidationError('تأیید متن رضایت‌نامه پیش از شروع الزامی است.')
      return
    }
    setValidationError(null)
    onStart({
      age: effectiveAge,
      profileCode: profileCode.trim() || 'TECHNICAL_TALENT_V1',
    })
  }

  return (
    <Card className="w-full max-w-[38rem] rounded-3xl border-border-subtle bg-card shadow-sm">
      <CardHeader className="space-y-2">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-brand text-brand-foreground shadow-sm shadow-brand/20">
            <BrainCircuit className="size-6" />
          </div>
          <div>
            <CardTitle className="text-lg font-bold text-foreground">
              آزمون انطباقی شناختی و هوش محاسباتی
            </CardTitle>
            <CardDescription className="text-xs">
              مدل انطباقی ۳PL IRT بدون ایجاد بار اضطرابی و زمان‌بندی شتاب‌زده
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-5">
          {/* User profile detection status */}
          {isAuthenticated && isComplete && profile ? (
            <div className="flex items-center justify-between rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-xs text-emerald-700 dark:text-emerald-300">
              <div className="flex items-center gap-3">
                <UserCheck className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="font-semibold">
                    دانش‌آموز شناسایی شد: {profile.firstName} {profile.lastName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    سن محاسبه‌شده بر اساس شناسنامه: {ageYears} سال
                  </p>
                </div>
              </div>
              <Button
                asChild
                variant="outline"
                size="xs"
                className="rounded-lg border-border-subtle bg-card"
              >
                <Link to="/profile">ویرایش پرونده</Link>
              </Button>
            </div>
          ) : isAuthenticated && !isProfileLoading ? (
            <div className="flex items-center justify-between rounded-2xl border border-brand-200 bg-brand-50/60 p-4 text-xs text-brand-900 dark:border-brand-800/40 dark:bg-brand-950/30 dark:text-brand-100">
              <div>
                <p className="font-semibold">پرونده دانش‌آموز هنوز تکمیل نشده است</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  توصیه می‌شود قبل از شروع آزمون مشخصات فردی را تکمیل کنید.
                </p>
              </div>
              <Button asChild size="xs" className="rounded-lg">
                <Link to="/profile">تکمیل پروفایل</Link>
              </Button>
            </div>
          ) : null}

          {examineeGate.status === 'missing' && (
            <div className="rounded-2xl border border-destructive/20 bg-destructive/10 p-4 text-xs text-destructive">
              این حساب به پروندهٔ مراجع وصل نیست. مشاور باید شناسهٔ احراز دانش‌آموز را روی مراجع ثبت کند.
            </div>
          )}
          {examineeGate.status === 'ready' && !examineeGate.activeConsent && (
            <div className="rounded-2xl border border-destructive/20 bg-destructive/10 p-4 text-xs text-destructive">
              رضایت فعال برای این پرونده ثبت نشده است. تا ثبت رضایت، شروع آزمون بسته است.
            </div>
          )}
          {examineeGate.status === 'anonymous' && (
            <div className="rounded-2xl border border-border-subtle bg-surface-subtle p-4 text-xs text-muted-foreground">
              ورود با حساب دانش‌آموز لازم است. آزمون بدون پرونده و رضایت فعال شروع نمی‌شود.
            </div>
          )}

          {/* Fallback Age Input if not authenticated or profile incomplete */}
          {(!isAuthenticated || !isComplete) && (
            <div className="space-y-1.5">
              <label htmlFor="student-age" className="block text-xs font-semibold text-foreground">
                سن دانش‌آموز (۸ تا ۱۸ سال)
              </label>
              <Input
                id="student-age"
                type="number"
                min={8}
                max={18}
                value={manualAge}
                onChange={(e) => setManualAge(e.target.value)}
                disabled={isSubmitting}
                className="h-10 rounded-xl border-border-subtle bg-surface-subtle"
              />
            </div>
          )}

          {/* Parental consent checkbox banner */}
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border-subtle bg-surface-subtle p-4 text-xs">
            <input
              type="checkbox"
              checked={parentalConsent}
              onChange={(e) => setParentalConsent(e.target.checked)}
              disabled={isSubmitting}
              className="mt-0.5 size-4 rounded-md accent-brand cursor-pointer"
            />
            <div className="space-y-1 text-muted-foreground leading-relaxed">
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <ShieldCheck className="size-4 text-brand" />
                <span>رضایت‌نامه آگاهانه والد یا سرپرست قانونی</span>
              </span>
              <p className="text-[11px]">
                تأیید می‌کنم که این ارزیابی با هدف راهنمایی مسیر آموزشی و مهارتی در حوزه فناوری
                اطلاعات و برنامه‌نویسی انجام می‌شود و یک ابزار غربالگری شناختی بدون برچسب‌گذاری
                پزشکی است. داده‌ها به‌صورت کپسوله‌شده و با حفظ کامل حریم خصوصی کودک نگهداری می‌شوند.
              </p>
            </div>
          </label>

          {validationError && (
            <div className="flex items-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
              <AlertCircle className="size-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}
        </CardContent>

        <CardFooter className="flex items-center justify-between border-t border-border-subtle pt-4">
          <Button asChild variant="ghost" size="sm" className="text-xs text-muted-foreground">
            <Link to="/" className="flex items-center gap-1">
              <ArrowLeft className="size-3.5" />
              <span>انصراف و بازگشت</span>
            </Link>
          </Button>

          <Button
            type="submit"
            disabled={isSubmitting || startBlocked || examineeLoading}
            className="rounded-xl shadow-sm shadow-brand/25"
          >
            {isSubmitting ? 'در حال آماده‌سازی نشست...' : 'ورود به محیط سنجش'}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
