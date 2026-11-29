import { useEffect, useRef, useState } from 'react'
import { Sparkles, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { PublicQuestion } from '../types/assessment.types'

export interface AssessmentRunnerProps {
  question: PublicQuestion
  answeredCount: number
  isSubmitting: boolean
  onSubmitAnswer: (params: {
    questionVersionId: number
    selectedOption: string
    responseTimeMs: number
    idempotencyKey: string
  }) => void
}

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `idemp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function AssessmentRunner({
  question,
  answeredCount,
  isSubmitting,
  onSubmitAnswer,
}: AssessmentRunnerProps) {
  const [selectedOption, setSelectedOption] = useState<string>('')
  const presentedAtRef = useRef<number>(0)
  const idempotencyKeyRef = useRef<string>('')

  // Initialize presentation timestamp and idempotency key when component mounts for the question
  useEffect(() => {
    presentedAtRef.current = performance.now()
    idempotencyKeyRef.current = createIdempotencyKey()
  }, [])

  const handleConfirm = () => {
    if (!selectedOption || isSubmitting) return
    const elapsedMs = Math.max(100, Math.round(performance.now() - presentedAtRef.current))
    onSubmitAnswer({
      questionVersionId: question.question_version_id,
      selectedOption,
      responseTimeMs: elapsedMs,
      idempotencyKey: idempotencyKeyRef.current,
    })
  }

  // Soft progress indicator calculation (target approx ~12-15 questions in CAT)
  const estimatedProgressPercent = Math.min(
    95,
    Math.max(10, Math.round((answeredCount / 12) * 100)),
  )

  return (
    <div className="w-full max-w-[46rem] space-y-4">
      {/* Gentle Header Progress Bar */}
      <div className="rounded-2xl border border-border-subtle bg-card p-4 shadow-2xs">
        <div className="flex items-center justify-between text-xs font-semibold text-foreground">
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-lg bg-brand-subtle text-xs font-bold text-brand">
              {question.sequence_number}
            </span>
            <span>گویه شماره {question.sequence_number}</span>
          </div>
          <span className="text-muted-foreground text-[11px]">
            پاسخ‌های ثبت‌شده: {answeredCount}
          </span>
        </div>
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-border-subtle">
          <div
            className="h-full rounded-full bg-linear-to-r from-brand to-chart-2 transition-all duration-500 ease-out"
            style={{ width: `${estimatedProgressPercent}%` }}
          />
        </div>
      </div>

      <Card className="overflow-hidden rounded-3xl border-border-subtle bg-card shadow-sm">
        <CardHeader className="space-y-3 pb-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-subtle px-3 py-1 text-xs font-semibold text-brand w-fit">
            <Sparkles className="size-3.5" />
            <span>تفکر تحلیلی و حل مسئله</span>
          </div>
          <CardTitle className="text-base font-bold leading-relaxed text-foreground md:text-lg">
            {question.content}
          </CardTitle>
          <CardDescription className="text-xs">
            پاسخ مناسب را با آرامش انتخاب کرده و دکمه ثبت را بزنید. آزمون با دقت مهارت شما هماهنگ
            می‌شود.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 pt-2">
          {/* Render visual diagram if present */}
          {question.diagram && (
            <div className="overflow-x-auto rounded-2xl border border-border-subtle bg-surface-subtle p-4 text-xs font-mono text-foreground leading-relaxed">
              <div className="mb-2 flex items-center justify-between text-[11px] font-sans text-muted-foreground">
                <span>نمودار / داده مسأله:</span>
                <span className="text-[10px]">شماتیک</span>
              </div>
              <pre className="whitespace-pre-wrap">{question.diagram}</pre>
            </div>
          )}

          {/* Options Grid */}
          <div className="space-y-2.5">
            {question.options.map((opt) => {
              const isSelected = selectedOption === opt.key
              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setSelectedOption(opt.key)}
                  className={`group flex w-full items-center gap-3.5 rounded-2xl border p-4 text-right text-sm transition-all duration-150 cursor-pointer ${
                    isSelected
                      ? 'border-brand bg-brand-subtle/80 text-foreground shadow-xs'
                      : 'border-border-subtle bg-card text-foreground hover:border-brand-300 hover:bg-surface-subtle'
                  }`}
                >
                  <span
                    className={`flex size-8 shrink-0 items-center justify-center rounded-xl border text-xs font-bold transition-colors ${
                      isSelected
                        ? 'border-brand bg-brand text-brand-foreground shadow-xs'
                        : 'border-border-subtle bg-surface-subtle text-muted-foreground group-hover:border-brand/40 group-hover:text-brand'
                    }`}
                  >
                    {opt.key}
                  </span>
                  <span className="leading-relaxed text-xs md:text-sm font-medium">{opt.text}</span>
                </button>
              )
            })}
          </div>
        </CardContent>

        <CardFooter className="flex items-center justify-between border-t border-border-subtle bg-surface-subtle/40 px-6 py-4">
          <span className="text-xs text-muted-foreground">
            {selectedOption
              ? `گزینه (${selectedOption}) انتخاب شده است`
              : 'لطفاً یک گزینه را انتخاب کنید'}
          </span>

          <Button
            type="button"
            disabled={!selectedOption || isSubmitting}
            onClick={handleConfirm}
            className="rounded-xl px-5 shadow-sm shadow-brand/20"
          >
            {isSubmitting ? (
              <span>در حال ارسال...</span>
            ) : (
              <span className="flex items-center gap-1.5">
                <span>ثبت پاسخ و گویه بعد</span>
                <Send className="size-3.5" />
              </span>
            )}
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
