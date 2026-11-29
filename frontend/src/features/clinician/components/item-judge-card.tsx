import { useState, useEffect } from 'react'
import { Gavel, CheckCircle2, AlertTriangle, Clock, Send, Flag, Trash2 } from 'lucide-react'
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
import type { ItemReviewResponse } from '../types/clinician.types'

export interface ItemJudgeCardProps {
  targetId: string
  targetVersion?: string
  questionText?: string
  options?: { key: string; text: string }[]
  correctKey?: string
  onComplete?: () => void
}

export function ItemJudgeCard({
  targetId,
  targetVersion = '1.0',
  questionText = 'کدام قطعه کد زیر شرط حلقه بی‌نهایت را ایجاد می‌کند؟',
  options = [
    { key: 'A', text: 'while (i < 10) { i++; }' },
    { key: 'B', text: 'while (true) { if (breakCondition) break; }' },
    { key: 'C', text: 'while (x > 0) { x = x + 1; }' },
    { key: 'D', text: 'for (let i=0; i<5; i++) {}' },
  ],
  correctKey = 'C',
  onComplete,
}: ItemJudgeCardProps) {
  const [relevance, setRelevance] = useState<number>(4)
  const [outOfExpertise, setOutOfExpertise] = useState<boolean>(false)
  const [keyIssue, setKeyIssue] = useState<boolean>(false)
  const [deleteRecommended, setDeleteRecommended] = useState<boolean>(false)
  const [notes, setNotes] = useState<string>('')
  const [revision, setRevision] = useState<number>(0)
  const [status, setStatus] = useState<'DRAFT' | 'SUBMITTED'>('DRAFT')

  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Debounced auto-save payload (1.1 seconds debounce per SKILL.md)
  const debouncedNotes = useDebounce(notes, 1100)

  // Auto-save draft effect
  useEffect(() => {
    let isCancelled = false
    const autoSaveDraft = async () => {
      if (status === 'SUBMITTED') return
      setIsSaving(true)
      try {
        const response: ItemReviewResponse = await clinicianApi.saveReview('ITEM', targetId, {
          targetVersion,
          status: 'DRAFT',
          expectedRevision: revision,
          relevance,
          outOfExpertise,
          keyIssue,
          deleteRecommended,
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

    if (debouncedNotes !== '') {
      void autoSaveDraft()
    }

    return () => {
      isCancelled = true
    }
  }, [
    debouncedNotes,
    relevance,
    outOfExpertise,
    keyIssue,
    deleteRecommended,
    targetId,
    targetVersion,
    revision,
    status,
  ])

  const handleFinalSubmit = async () => {
    setIsSaving(true)
    setErrorMsg(null)
    try {
      const response = await clinicianApi.saveReview('ITEM', targetId, {
        targetVersion,
        status: 'SUBMITTED',
        expectedRevision: revision,
        relevance,
        outOfExpertise,
        keyIssue,
        deleteRecommended,
        notes,
      })
      setRevision(response.revision)
      setStatus('SUBMITTED')
      setLastSavedAt(new Date())
      onComplete?.()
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
                میزکار داوری و اعتبارسنجی سؤال (Item Review)
              </CardTitle>
              <CardDescription className="text-xs">
                شناسه گویه: {targetId} • نسخه: {targetVersion} • شماره تجدیدنظر:{' '}
                <span className="font-mono text-brand font-bold">{revision}</span>
              </CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isSaving ? (
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground animate-pulse">
                <Clock className="size-3" />
                <span>در حال ذخیره پیش‌نویس...</span>
              </span>
            ) : lastSavedAt ? (
              <span className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-3" />
                <span>ذخیره خودکار پیش‌نویس</span>
              </span>
            ) : null}

            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                status === 'SUBMITTED'
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'bg-brand-subtle text-brand'
              }`}
            >
              {status === 'SUBMITTED' ? 'ثبت قطعی‌شده' : 'پیش‌نویس'}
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
          <p className="text-xs font-bold text-foreground leading-relaxed">{questionText}</p>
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
                {opt.key === correctKey && (
                  <span className="mr-2 text-[10px] text-emerald-600">(کلید صحیح)</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* CVI Rating (Content Validity Index) */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-foreground">
            میزان ارتباط با شایستگی محاسباتی (CVI Relevance: ۱ تا ۴):
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { val: 1, label: '۱ - کاملاً غیرمرتبط' },
              { val: 2, label: '۲ - نیازمند بازنگری جدی' },
              { val: 3, label: '۳ - مرتبط با اصلاحات جزئی' },
              { val: 4, label: '۴ - کاملاً مرتبط و استاندارد' },
            ].map((item) => (
              <button
                key={item.val}
                type="button"
                onClick={() => setRelevance(item.val)}
                className={`rounded-xl border p-2.5 text-xs text-center transition-all cursor-pointer ${
                  relevance === item.val
                    ? 'border-brand bg-brand text-brand-foreground font-bold shadow-xs'
                    : 'border-border-subtle bg-surface-subtle text-foreground hover:border-brand/40'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Critical Flags / Expert Flags */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex items-center gap-2 rounded-2xl border border-border-subtle bg-card p-3 text-xs cursor-pointer hover:bg-surface-subtle/50">
            <input
              type="checkbox"
              checked={outOfExpertise}
              onChange={(e) => setOutOfExpertise(e.target.checked)}
              className="size-4 accent-brand rounded cursor-pointer"
            />
            <span className="text-muted-foreground">خارج از تخصص من (حذف از مخرج CVI)</span>
          </label>

          <label className="flex items-center gap-2 rounded-2xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs cursor-pointer hover:bg-amber-500/10">
            <input
              type="checkbox"
              checked={keyIssue}
              onChange={(e) => setKeyIssue(e.target.checked)}
              className="size-4 accent-amber-600 rounded cursor-pointer"
            />
            <span className="text-amber-700 dark:text-amber-300 flex items-center gap-1">
              <Flag className="size-3.5" />
              <span>ابهام یا اشکال در کلید سؤال</span>
            </span>
          </label>

          <label className="flex items-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/5 p-3 text-xs cursor-pointer hover:bg-destructive/10">
            <input
              type="checkbox"
              checked={deleteRecommended}
              onChange={(e) => setDeleteRecommended(e.target.checked)}
              className="size-4 accent-destructive rounded cursor-pointer"
            />
            <span className="text-destructive flex items-center gap-1">
              <Trash2 className="size-3.5" />
              <span>پیشنهاد حذف قطعی گویه</span>
            </span>
          </label>
        </div>

        {/* Notes / Suggestions */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            یادداشت تخصصی داور (ذخیره خودکار با وقفه ۱.۱ ثانیه):
          </label>
          <textarea
            rows={3}
            placeholder="نکات بالینی، پیشنهاد اصلاح متن یا بازنگری باند سنی..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-2xl border border-border-subtle bg-surface-subtle p-3 text-xs text-foreground focus:border-brand focus:outline-none"
          />
        </div>
      </CardContent>

      <CardFooter className="flex items-center justify-between border-t border-border-subtle bg-surface-subtle/40 px-6 py-4">
        <span className="text-xs text-muted-foreground">
          {status === 'SUBMITTED'
            ? 'رأی شما به صورت رسمی ثبت گردیده است'
            : 'پیش‌نویس خودکار ذخیره می‌شود'}
        </span>

        <Button
          type="button"
          onClick={handleFinalSubmit}
          disabled={isSaving || status === 'SUBMITTED'}
          className="rounded-xl shadow-sm shadow-brand/20"
        >
          <Send className="size-3.5" />
          <span>ثبت قطعی رأی داوری</span>
        </Button>
      </CardFooter>
    </Card>
  )
}
