import { useState, useEffect } from 'react'
import { Gavel, CheckCircle2, AlertTriangle, Clock, Send, XCircle, Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useDebounce } from '@/hooks'
import { ApiError } from '@/services/api'
import { clinicianApi } from '../api/clinician.api'
import type { ItemReviewResponse, ReviewDecision } from '../types/clinician.types'

export interface ItemJudgeCardProps {
  targetId: string
  targetVersion?: string
  questionText?: string
  diagram?: string | null
  options?: { key: string; text: string }[]
  correctKey?: string
  minAge?: number
  maxAge?: number
  initialDecision?: ReviewDecision | null
  initialNotes?: string | null
  onComplete?: (decision: ReviewDecision) => void
}

const DECISION_OPTIONS: {
  value: ReviewDecision
  label: string
  description: string
  activeClass: string
  icon: typeof CheckCircle2
}[] = [
  {
    value: 'ACCEPTED',
    label: 'تأیید نهایی (Accept)',
    description: 'سؤال استاندارد است و مستقیماً در آزمون دانش‌آموزان فعال می‌شود.',
    activeClass:
      'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold shadow-xs',
    icon: CheckCircle2,
  },
  {
    value: 'NEEDS_REVISION',
    label: 'نیازمند اصلاح (Needs Revision)',
    description: 'سؤال غیرفعال می‌ماند تا ایراد مطرح‌شده در کامنت اصلاح شود.',
    activeClass:
      'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold shadow-xs',
    icon: Wrench,
  },
  {
    value: 'REJECTED',
    label: 'رد سؤال (Reject)',
    description: 'سؤال نامناسب است، بایگانی می‌شود و در آزمون استفاده نخواهد شد.',
    activeClass:
      'border-destructive bg-destructive/10 text-destructive font-bold shadow-xs',
    icon: XCircle,
  },
]

export function ItemJudgeCard({
  targetId,
  targetVersion = '1.0',
  questionText,
  diagram,
  options = [],
  correctKey,
  minAge,
  maxAge,
  initialDecision = 'ACCEPTED',
  initialNotes = '',
  onComplete,
}: ItemJudgeCardProps) {
  const [decision, setDecision] = useState<ReviewDecision>(initialDecision ?? 'ACCEPTED')
  const [notes, setNotes] = useState<string>(initialNotes ?? '')
  const [revision, setRevision] = useState<number>(0)
  const [status, setStatus] = useState<'DRAFT' | 'SUBMITTED'>('DRAFT')

  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const debouncedNotes = useDebounce(notes, 1100)

  useEffect(() => {
    let isCancelled = false
    const autoSaveDraft = async () => {
      if (status === 'SUBMITTED') return
      setIsSaving(true)
      try {
        const response: ItemReviewResponse = await clinicianApi.saveReview('ITEM', targetId, {
          targetVersion,
          status: 'DRAFT',
          expectedRevision: revision > 0 ? revision : undefined,
          decision,
          minAge,
          maxAge,
          suggestedAction: decision,
          keyIssue: decision === 'NEEDS_REVISION',
          deleteRecommended: decision === 'REJECTED',
          relevance: decision === 'ACCEPTED' ? 4 : decision === 'NEEDS_REVISION' ? 2 : 1,
          notes: debouncedNotes,
        })
        if (!isCancelled) {
          setRevision(response.revision)
          setLastSavedAt(new Date())
          setErrorMsg(null)
        }
      } catch (err) {
        if (!isCancelled) {
          if (err instanceof ApiError && err.status === 409) {
            setErrorMsg('تعارض نسخه (409 Conflict): نظر توسط داور دیگری ویرایش شده است.')
          }
        }
      } finally {
        if (!isCancelled) setIsSaving(false)
      }
    }

    if (debouncedNotes.trim() !== '') {
      void autoSaveDraft()
    }

    return () => {
      isCancelled = true
    }
  }, [debouncedNotes, decision, targetId, targetVersion, minAge, maxAge, revision, status])

  const handleFinalSubmit = async () => {
    if ((decision === 'REJECTED' || decision === 'NEEDS_REVISION') && notes.trim() === '') {
      setErrorMsg('لطفاً برای گزینه «نیازمند اصلاح» یا «رد سؤال»، علت و ایراد سؤال را در باکس کامنت بنویسید.')
      return
    }

    setIsSaving(true)
    setErrorMsg(null)
    try {
      const response = await clinicianApi.saveReview('ITEM', targetId, {
        targetVersion,
        status: 'SUBMITTED',
        expectedRevision: revision > 0 ? revision : undefined,
        decision,
        minAge,
        maxAge,
        suggestedAction: decision,
        keyIssue: decision === 'NEEDS_REVISION',
        deleteRecommended: decision === 'REJECTED',
        relevance: decision === 'ACCEPTED' ? 4 : decision === 'NEEDS_REVISION' ? 2 : 1,
        notes: notes.trim(),
      })
      setRevision(response.revision)
      setStatus('SUBMITTED')
      setLastSavedAt(new Date())
      onComplete?.(decision)
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setErrorMsg('خطای ۴۰۹: تعارض هم‌زمانی در ثبت نهایی رأی داوری.')
      } else if (err instanceof ApiError) {
        setErrorMsg(err.message)
      } else {
        setErrorMsg('خطا در ثبت نهایی رأی داوری.')
      }
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card className="rounded-3xl border-border-subtle bg-card shadow-sm">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-9 items-center justify-center rounded-xl bg-brand-subtle text-brand">
              <Gavel className="size-4.5" />
            </span>
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                داوری سه‌حالته سؤال (Item Review)
              </CardTitle>
              <CardDescription className="text-xs">
                کد سؤال: <span className="font-mono font-semibold">{targetId}</span>
                {minAge !== undefined && maxAge !== undefined && (
                  <>
                    {' '}
                    • رده سنی: <span className="font-semibold text-brand">{minAge} تا {maxAge} سال</span>
                  </>
                )}{' '}
                • شماره تجدیدنظر: <span className="font-mono text-brand font-bold">{revision}</span>
              </CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isSaving ? (
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground animate-pulse">
                <Clock className="size-3" />
                <span>در حال ذخیره...</span>
              </span>
            ) : lastSavedAt ? (
              <span className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-3" />
                <span>ذخیره شد</span>
              </span>
            ) : null}

            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                status === 'SUBMITTED'
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'bg-brand-subtle text-brand'
              }`}
            >
              {status === 'SUBMITTED' ? 'ثبت قطعی و همگام‌سازی شده' : 'در حال بررسی'}
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertTriangle className="size-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Question Content Display */}
        <div className="rounded-2xl border border-border-subtle bg-surface-subtle p-4 space-y-3">
          <p className="text-xs font-bold text-foreground leading-relaxed">
            {questionText ?? `داوری سؤال ${targetId}`}
          </p>
          {diagram && (
            <pre className="whitespace-pre-wrap rounded-xl border border-border-subtle bg-card p-3 font-mono text-[11px] text-foreground">
              {diagram}
            </pre>
          )}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
            {options.map((opt) => (
              <div
                key={opt.key}
                className={`rounded-xl border p-2.5 ${
                  opt.key === correctKey
                    ? 'border-emerald-500/40 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300 font-semibold'
                    : 'border-border-subtle bg-card text-muted-foreground'
                }`}
              >
                <span className="font-bold ml-1.5">{opt.key}:</span>
                <span>{opt.text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 3-State Review Decision */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-foreground">
            نتیجه داوری مشاور (فقط سؤالات «تأیید نهایی» وارد آزمون می‌شوند):
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {DECISION_OPTIONS.map((opt) => {
              const Icon = opt.icon
              const isSelected = decision === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setDecision(opt.value)
                    if (status === 'SUBMITTED') setStatus('DRAFT')
                  }}
                  className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-start text-xs transition-all cursor-pointer ${
                    isSelected
                      ? opt.activeClass
                      : 'border-border-subtle bg-surface-subtle text-foreground hover:border-brand/40'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <Icon className="size-4 shrink-0" />
                    <span>{opt.label}</span>
                  </span>
                  <span className="text-[11px] font-normal opacity-85 leading-relaxed">
                    {opt.description}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Clinician Comment Box */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            کامنت مشاور درباره ایراد یا نکته سؤال
            {(decision === 'REJECTED' || decision === 'NEEDS_REVISION') && (
              <span className="text-destructive mr-1">* (الزامی برای رد یا اصلاح)</span>
            )}
          </label>
          <textarea
            rows={3}
            placeholder="اگر سؤال ایراد نگارشی، ابهام علمی، تناسب نداشتن با رده سنی یا مشکل در گزینه‌ها دارد اینجا بنویسید..."
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value)
              if (status === 'SUBMITTED') setStatus('DRAFT')
            }}
            className="w-full rounded-2xl border border-border-subtle bg-surface-subtle p-3 text-xs text-foreground focus:border-brand focus:outline-none"
          />
        </div>
      </CardContent>

      <CardFooter className="flex items-center justify-between border-t border-border-subtle bg-surface-subtle/40 px-6 py-4">
        <span className="text-xs text-muted-foreground">
          {status === 'SUBMITTED'
            ? 'وضعیت سؤال با سرویس آزمون همگام‌سازی شد.'
            : 'با ثبت نهایی، وضعیت سؤال فوراً در موتور آزمون اعمال می‌شود.'}
        </span>

        <Button
          type="button"
          onClick={handleFinalSubmit}
          disabled={isSaving}
          className="rounded-xl shadow-sm shadow-brand/20"
        >
          <Send className="size-3.5" />
          <span>{status === 'SUBMITTED' ? 'به‌روزرسانی رأی داوری' : 'ثبت نهایی و اعمال در آزمون'}</span>
        </Button>
      </CardFooter>
    </Card>
  )
}
