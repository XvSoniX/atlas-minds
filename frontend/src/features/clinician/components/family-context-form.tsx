import { useState, type FormEvent } from 'react'
import { ClipboardList, CheckCircle2, AlertCircle, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ApiError } from '@/services/api'
import { clinicianApi } from '../api/clinician.api'

export interface FamilyContextFormProps {
  sessionId: string
  examineeId: string
  onSaved?: () => void
}

// P01-P10 questions without PII (non-evaluative background context)
const QUESTIONS = [
  {
    id: 'P01',
    text: 'آیا کودک تجربه قبلی کلاس‌های رباتیک یا اسکرچ دارد؟ (این سابقه هرگز امتیاز محسوب نمی‌شود)',
  },
  { id: 'P02', text: 'میزان آشنایی عمومی کودک با بازی‌های فکری و پازل‌ها چگونه است؟' },
  { id: 'P03', text: 'کودک هنگام برخورد با مسأله دشوار معمولاً چه واکنشی نشان می‌دهد؟' },
  { id: 'P04', text: 'علاقه کودک به کار با کامپیوتر یا تبلت چقدر است؟' },
  { id: 'P05', text: 'توانایی تمرکز پایدار کودک در فعالیت‌های ذهنی انفرادی چگونه است؟' },
  { id: 'P06', text: 'آیا کودک از حل مسائل عددی یا معماهای منطقی لذت می‌برد؟' },
  { id: 'P07', text: 'میزان تمایل کودک به باز کردن وسایل و کشف نحوه کارکرد آن‌ها چقدر است؟' },
  { id: 'P08', text: 'آیا در خانواده افراد علاقه‌مند یا شاغل در حوزه مهندسی/IT حضور دارند؟' },
  { id: 'P09', text: 'کودک چقدر در برنامه‌ریزی قدم‌به‌قدم برای کارهای روزمره مهارت دارد؟' },
  {
    id: 'P10',
    text: 'نگرش کلی والدین نسبت به ورود کودک به حوزه‌های برنامه‌نویسی و هوش مصنوعی چیست؟',
  },
]

export function FamilyContextForm({ sessionId, examineeId, onSaved }: FamilyContextFormProps) {
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleSelect = (qId: string, val: string) => {
    setAnswers((prev) => ({ ...prev, [qId]: val }))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setErrorMsg(null)
    setSuccessMsg(null)

    try {
      await clinicianApi.saveFamilyContext(sessionId, {
        examineeId,
        formVersion: '1.0',
        answersJson: JSON.stringify(answers),
      })
      setSuccessMsg('پرسشنامه بستر خانواده (P01-P10) با موفقیت به عنوان تصویر ثابت نشست ثبت شد.')
      onSaved?.()
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message || 'خطا در ثبت پرسشنامه.')
      } else {
        setErrorMsg('خطای نامشخص در ثبت اطلاعات.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card className="rounded-3xl border-border-subtle bg-card shadow-sm">
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-xl bg-brand-subtle text-brand">
            <ClipboardList className="size-5" />
          </div>
          <div>
            <CardTitle className="text-base font-bold text-foreground">
              پرسشنامه پیش از آزمون زمینه خانواده (P01–P10)
            </CardTitle>
            <CardDescription className="text-xs">
              ثبت بستر رشدی و نگرشی بدون PII (این موارد هرگز به امتیاز هوش یا استعداد تبدیل
              نمی‌شوند)
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
              <AlertCircle className="size-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="space-y-3.5">
            {QUESTIONS.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-2xl border border-border-subtle bg-surface-subtle/50 p-3.5 space-y-2"
              >
                <div className="flex items-start gap-2 text-xs font-semibold text-foreground">
                  <span className="font-mono text-brand">{idx + 1}.</span>
                  <span className="leading-relaxed">{q.text}</span>
                </div>

                <div className="flex flex-wrap gap-2 pt-1 text-xs">
                  {['پایین / به ندرت', 'متوسط / تا حدی', 'بالا / بسیار زیاد'].map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => handleSelect(q.id, choice)}
                      className={`rounded-xl border px-3 py-1.5 transition-all cursor-pointer ${
                        answers[q.id] === choice
                          ? 'border-brand bg-brand text-brand-foreground font-semibold shadow-xs'
                          : 'border-border-subtle bg-card text-muted-foreground hover:bg-surface-subtle'
                      }`}
                    >
                      {choice}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>

        <CardFooter className="flex items-center justify-between border-t border-border-subtle bg-surface-subtle/40 px-6 py-4">
          <span className="text-xs text-muted-foreground">
            پاسخ داده شده: {Object.keys(answers).length} از ۱۰
          </span>

          <Button
            type="submit"
            disabled={isSubmitting || Object.keys(answers).length < 5}
            className="rounded-xl shadow-sm shadow-brand/20"
          >
            <Save className="size-3.5" />
            <span>{isSubmitting ? 'در حال ثبت...' : 'ثبت قطعی پرسشنامه بستر'}</span>
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
