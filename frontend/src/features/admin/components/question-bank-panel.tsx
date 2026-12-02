import { useEffect, useState, type FormEvent } from 'react'
import { AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ApiError } from '@/services/api'
import { adminApi, type QuestionBankItem } from '../api/admin.api'

type AgeBandFilter = 'ALL' | '8-12' | '12-14' | '14-18'

const AGE_BAND_OPTIONS: { value: AgeBandFilter; label: string; min?: number; max?: number }[] = [
  { value: 'ALL', label: 'همه رده‌های سنی (۸ تا ۱۸ سال)' },
  { value: '8-12', label: 'باند الف: ۸ تا ۱۲ سال (دبستان)', min: 8, max: 12 },
  { value: '12-14', label: 'باند ب: ۱۲ تا ۱۴ سال (متوسطه اول)', min: 12, max: 14 },
  { value: '14-18', label: 'باند ج: ۱۴ تا ۱۸ سال (متوسطه دوم)', min: 14, max: 18 },
]

export function QuestionBankPanel() {
  const [items, setItems] = useState<QuestionBankItem[]>([])
  const [ageBandFilter, setAgeBandFilter] = useState<AgeBandFilter>('ALL')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [content, setContent] = useState('')
  const [correctAnswer, setCorrectAnswer] = useState('A')
  const [minAge, setMinAge] = useState('8')
  const [maxAge, setMaxAge] = useState('12')
  const [isSaving, setIsSaving] = useState(false)

  const getAgeParams = (band: AgeBandFilter) => {
    const found = AGE_BAND_OPTIONS.find((opt) => opt.value === band)
    return found?.min !== undefined && found?.max !== undefined
      ? { min_age: found.min, max_age: found.max }
      : undefined
  }

  const load = async (band: AgeBandFilter = ageBandFilter) => {
    const rows = await adminApi.listQuestions(getAgeParams(band))
    setItems(rows)
  }

  useEffect(() => {
    let cancelled = false
    adminApi
      .listQuestions(getAgeParams(ageBandFilter))
      .then((rows) => {
        if (!cancelled) setItems(rows)
      })
      .catch((err: unknown) => {
        if (!cancelled) setErrorMsg(err instanceof ApiError ? err.message : 'بانک سؤال خوانده نشد.')
      })
    return () => {
      cancelled = true
    }
  }, [ageBandFilter])

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault()
    setErrorMsg(null)
    setIsSaving(true)
    try {
      await adminApi.createQuestion({
        code: code.trim(),
        content: content.trim(),
        options: [
          { key: 'A', text: 'گزینه الف' },
          { key: 'B', text: 'گزینه ب' },
          { key: 'C', text: 'گزینه ج' },
          { key: 'D', text: 'گزینه د' },
        ],
        correct_answer: correctAnswer,
        dimensions: { logical_reasoning: 1 },
        difficulty: 0,
        discrimination: 1,
        min_age: Number(minAge),
        max_age: Number(maxAge),
      })
      setCode('')
      setContent('')
      await load()
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'ثبت سؤال ناموفق بود.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card className="rounded-3xl border-border-subtle">
        <CardHeader>
          <CardTitle className="text-base">سؤال تازه</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-2">
            <Input value={code} onChange={(event) => setCode(event.target.value)} placeholder="کد سؤال" required />
            <Input value={content} onChange={(event) => setContent(event.target.value)} placeholder="متن سؤال" required />
            <Input value={minAge} onChange={(event) => setMinAge(event.target.value)} type="number" min={8} max={18} />
            <Input value={maxAge} onChange={(event) => setMaxAge(event.target.value)} type="number" min={8} max={18} />
            <label className="text-xs">
              کلید، فقط برای ذخیره در بانک
              <select
                value={correctAnswer}
                onChange={(event) => setCorrectAnswer(event.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-border-subtle bg-surface-subtle px-3"
              >
                {['A', 'B', 'C', 'D'].map((key) => (
                  <option key={key} value={key}>
                    {key}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? 'در حال ثبت...' : 'انتشار سؤال'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {errorMsg && (
        <div className="flex items-center gap-2 text-xs text-destructive">
          <AlertCircle className="size-4" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface-subtle p-3">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-foreground">فیلتر رده سنی سؤالات:</span>
          <select
            aria-label="فیلتر رده سنی سؤالات"
            value={ageBandFilter}
            onChange={(event) => setAgeBandFilter(event.target.value as AgeBandFilter)}
            className="h-9 rounded-xl border border-border-subtle bg-card px-3 text-xs text-foreground"
          >
            {AGE_BAND_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <span className="text-xs text-muted-foreground">تعداد نمایش‌داده‌شده: {items.length} سؤال</span>
      </div>

      <div className="space-y-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-card p-3 text-xs"
          >
            <div>
              <p className="font-semibold">{item.code}</p>
              <p className="mt-1 text-muted-foreground">{item.content}</p>
              <p className="mt-1">
                {item.min_age}–{item.max_age} · {item.status} · {item.is_active ? 'فعال' : 'غیرفعال'}
              </p>
            </div>
            {!item.is_active && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  void adminApi.activateQuestion(item.id).then(() => load())
                }}
              >
                فعال‌سازی
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
