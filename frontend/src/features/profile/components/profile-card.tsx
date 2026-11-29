import { Link } from 'react-router'
import { User, Award, BrainCircuit, ArrowLeft, CheckCircle2, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { calculateAge, calculateAgeBand, getAgeBandLabel } from '../lib/age-utils'
import type { UserProfile } from '../types/profile.types'

export interface ProfileCardProps {
  profile: UserProfile | null
  isLoading?: boolean
}

export function ProfileCard({ profile, isLoading = false }: ProfileCardProps) {
  if (isLoading) {
    return (
      <Card className="rounded-3xl border-border-subtle bg-card shadow-sm p-6 text-center text-xs text-muted-foreground">
        در حال بارگذاری اطلاعات پروفایل...
      </Card>
    )
  }

  if (!profile) {
    return (
      <Card className="rounded-3xl border-border-subtle bg-card shadow-sm">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-2xl bg-brand-subtle text-brand">
            <User className="size-6" />
          </div>
          <CardTitle className="text-base font-bold text-foreground">
            پروفایل دانش‌آموز تکمیل نشده است
          </CardTitle>
          <CardDescription className="text-xs">
            برای ورود به آزمون انطباقی، ابتدا نام و تاریخ تولد خود را ثبت نمایید.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const age = calculateAge(profile.dateOfBirth)
  const calculation = calculateAgeBand(age)

  return (
    <Card className="overflow-hidden rounded-3xl border-border-subtle bg-card shadow-sm">
      <div className="bg-linear-to-l from-brand-50 to-brand-100/40 p-6 dark:from-brand-950/40 dark:to-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-brand text-xl font-bold text-brand-foreground shadow-sm shadow-brand/20">
              {profile.firstName.slice(0, 1)}
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">
                {profile.firstName} {profile.lastName}
              </h3>
              <p className="text-xs text-muted-foreground">
                شناسه سیستمی: {profile.id.slice(0, 8)}...
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-3.5" />
              <span>پروفایل تکمیل‌شده</span>
            </span>
          </div>
        </div>
      </div>

      <CardContent className="space-y-4 p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-border-subtle bg-surface-subtle p-3.5">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="size-3.5" />
              <span>سن تقویمی</span>
            </div>
            <p className="mt-1.5 text-sm font-bold text-foreground">{age} سال</p>
          </div>

          <div className="rounded-2xl border border-border-subtle bg-surface-subtle p-3.5">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Award className="size-3.5" />
              <span>رده روان‌سنجی</span>
            </div>
            <p className="mt-1.5 text-sm font-bold text-brand">{calculation.ageBand}</p>
          </div>

          <div className="rounded-2xl border border-border-subtle bg-surface-subtle p-3.5">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <BrainCircuit className="size-3.5" />
              <span>وضعیت ارزیابی</span>
            </div>
            <p className="mt-1.5 text-sm font-bold text-emerald-600 dark:text-emerald-400">
              {calculation.isEligibleForAssessment ? 'مجاز به سنجش' : 'غیرمجاز'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface-subtle p-4">
          <span className="text-xs font-semibold text-foreground">شرح باند ارزیابی:</span>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {getAgeBandLabel(calculation.ageBand)}
          </p>
        </div>

        <div className="pt-2">
          <Button asChild className="w-full rounded-xl shadow-sm shadow-brand/20">
            <Link to="/assessment" className="flex items-center justify-center gap-2">
              <BrainCircuit className="size-4" />
              <span>ورود به آزمون انطباقی شناختی با این پروفایل</span>
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
