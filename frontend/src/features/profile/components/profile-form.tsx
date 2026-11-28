import { useState, type FormEvent } from 'react'
import { User, Calendar, Save, AlertCircle, CheckCircle2 } from 'lucide-react'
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
import { calculateAge, calculateAgeBand, getAgeBandLabel } from '../lib/age-utils'
import type { UserProfile, CreateProfileRequest } from '../types/profile.types'

export interface ProfileFormProps {
  initialProfile?: UserProfile | null
  onSave: (data: Omit<CreateProfileRequest, 'authUserId'>) => Promise<void>
  isLoading?: boolean
}

export function ProfileForm({ initialProfile, onSave, isLoading = false }: ProfileFormProps) {
  const [firstName, setFirstName] = useState(initialProfile?.firstName || '')
  const [lastName, setLastName] = useState(initialProfile?.lastName || '')
  const [dateOfBirth, setDateOfBirth] = useState(initialProfile?.dateOfBirth || '')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const calculatedAge = dateOfBirth ? calculateAge(dateOfBirth) : 0
  const ageBandInfo = calculateAgeBand(calculatedAge)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)
    setSuccessMessage(null)

    const trimmedFirst = firstName.trim()
    const trimmedLast = lastName.trim()

    if (!trimmedFirst) {
      setErrorMessage('نام الزامی است.')
      return
    }

    if (!trimmedLast) {
      setErrorMessage('نام خانوادگی الزامی است.')
      return
    }

    if (!dateOfBirth) {
      setErrorMessage('تاریخ تولد الزامی است.')
      return
    }

    if (!ageBandInfo.isEligibleForAssessment) {
      setErrorMessage(
        `سن وارد شده (${calculatedAge} سال) در بازه استاندارد ارزیابی شناختی (۸ تا ۱۸ سال) قرار ندارد.`,
      )
      return
    }

    try {
      await onSave({
        firstName: trimmedFirst,
        lastName: trimmedLast,
        dateOfBirth,
      })
      setSuccessMessage('مشخصات کاربری با موفقیت ذخیره شد.')
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message || 'خطا در ثبت اطلاعات در سامانه.')
      } else {
        setErrorMessage('خطای نامشخص در ثبت اطلاعات.')
      }
    }
  }

  return (
    <Card className="w-full max-w-[36rem] rounded-3xl border-border-subtle bg-card shadow-sm">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-2xl bg-brand-subtle text-brand">
            <User className="size-5" />
          </div>
          <div>
            <CardTitle className="text-base font-bold text-foreground">
              مشخصات فردی دانش‌آموز / کاربر
            </CardTitle>
            <CardDescription className="text-xs">
              اطلاعات پایه جهت تعیین باند سنی و کالیبراسیون سؤالات انطباقی (3PL IRT)
            </CardDescription>
          </div>
        </div>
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground" htmlFor="profile-firstName">
                نام
              </label>
              <Input
                id="profile-firstName"
                placeholder="مثال: پارسا"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                disabled={isLoading}
                className="h-10 rounded-xl border-border-subtle bg-surface-subtle"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground" htmlFor="profile-lastName">
                نام خانوادگی
              </label>
              <Input
                id="profile-lastName"
                placeholder="مثال: رستمی"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                disabled={isLoading}
                className="h-10 rounded-xl border-border-subtle bg-surface-subtle"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-foreground" htmlFor="profile-dob">
                تاریخ تولد (میلادی)
              </label>
              {Boolean(dateOfBirth) && (
                <span className="text-[11px] font-medium text-brand">سن: {calculatedAge} سال</span>
              )}
            </div>
            <div className="relative">
              <Input
                id="profile-dob"
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                disabled={isLoading}
                className="h-10 rounded-xl border-border-subtle bg-surface-subtle pr-9"
              />
              <Calendar className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            </div>
            <p className="text-[11px] text-muted-foreground">
              بازه سنی مجاز جهت شرکت در آزمون‌های استعدادیابی ۸ تا ۱۸ سال است.
            </p>
          </div>

          {/* Age Band Preview Card */}
          {Boolean(dateOfBirth) && (
            <div
              className={`rounded-2xl border p-3.5 text-xs ${
                ageBandInfo.isEligibleForAssessment
                  ? 'border-brand-200 bg-brand-50/60 text-brand-900 dark:border-brand-800/40 dark:bg-brand-950/30 dark:text-brand-100'
                  : 'border-destructive/30 bg-destructive/5 text-destructive'
              }`}
            >
              <div className="flex items-center justify-between font-semibold">
                <span>رده‌بندی سنی سامانه:</span>
                <span className="rounded-full bg-card px-2 py-0.5 text-[10px] shadow-2xs">
                  {ageBandInfo.ageBand}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed">
                {getAgeBandLabel(ageBandInfo.ageBand)}
              </p>
            </div>
          )}
        </CardContent>

        <CardFooter className="flex items-center justify-between border-t border-border-subtle pt-4">
          <span className="text-xs text-muted-foreground">
            {initialProfile?.id ? 'پروفایل پیش‌تر ثبت شده است' : 'ثبت اولیه مشخصات'}
          </span>
          <Button
            type="submit"
            disabled={isLoading}
            className="rounded-xl shadow-sm shadow-brand/20"
          >
            <Save className="size-4" />
            <span>{isLoading ? 'در حال ذخیره...' : 'ذخیره تغییرات'}</span>
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
