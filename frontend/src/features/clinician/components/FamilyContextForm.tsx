import { useEffect, useState } from 'react'
import { CheckCircle2, Save, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PanelBadge, PanelSectionTitle } from '@/components/shared'
import { clinicianApi } from '../api/clinicianApi'
import { ApiError } from '../api/client'
import { useAutosave } from '../hooks/useAutosave'
import {
  FAMILY_CONTEXT_OPTIONS,
  FAMILY_CONTEXT_QUESTIONS,
  type FamilyContextAnswers,
} from '../types'

export function FamilyContextForm({ sessionId }: { sessionId: string }) {
  const [answers, setAnswers] = useState<FamilyContextAnswers>({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string>()
  const [saveError, setSaveError] = useState<string>()
  const [saved, setSaved] = useState(false)
  const [versionNo, setVersionNo] = useState<number>()
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    let alive = true
    clinicianApi
      .familyContext(sessionId)
      .then((response) => {
        if (!alive) return
        if (response) {
          setAnswers(response.answers)
          setVersionNo(response.versionNo)
        }
      })
      .catch((error: unknown) => {
        if (!alive) return
        setLoadError(
          error instanceof ApiError ? error.title : 'دریافت فرم زمینهٔ خانواده ناموفق بود.',
        )
      })
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [sessionId])

  const autosave = useAutosave<FamilyContextAnswers>({
    payload: answers,
    // Only start autosaving after the clinician edits: loading the snapshot must not write it back.
    enabled: touched && !loading,
    save: async (draft) => {
      await clinicianApi.saveFamilyContext(sessionId, draft)
    },
  })

  const answered = FAMILY_CONTEXT_QUESTIONS.filter((question) => answers[question.code]).length

  const saveNow = async () => {
    setSaveError(undefined)
    try {
      await clinicianApi.saveFamilyContext(sessionId, answers)
      setSaved(true)
      setVersionNo((prev) => (prev ?? 0) + 1)
    } catch (cause) {
      setSaved(false)
      setSaveError(cause instanceof ApiError ? cause.title : 'ذخیرهٔ فرم ناموفق بود.')
    }
  }

  return (
    <div className="space-y-4">
      <PanelSectionTitle
        title="فرم زمینهٔ خانواده (P01–P10)"
        description="فرم کوتاه ۲ تا ۳ دقیقه‌ای، بدون نام، مدرسه یا تشخیص. همهٔ گزینه‌ها از پیش تعیین‌شده‌اند تا اطلاعات هویتی ثبت نشود."
        actions={
          <>
            <PanelBadge tone={answered === FAMILY_CONTEXT_QUESTIONS.length ? 'ok' : 'muted'}>
              {answered} از {FAMILY_CONTEXT_QUESTIONS.length} پاسخ
            </PanelBadge>
            {versionNo !== undefined && <PanelBadge tone="muted">نسخهٔ {versionNo}</PanelBadge>}
          </>
        }
      />

      {loadError && (
        <div role="alert" className="panel-note border-destructive/40 text-destructive">
          {loadError}
        </div>
      )}

      <div className="grid gap-4">
        {FAMILY_CONTEXT_QUESTIONS.map((question) => (
          <label key={question.code} className="panel-field">
            <span>
              <span dir="ltr" className="font-mono text-xs text-muted-foreground">
                {question.code}
              </span>
              {' — '}
              {question.label}
            </span>
            <select
              value={answers[question.code] ?? ''}
              onChange={(event) => {
                setTouched(true)
                setSaved(false)
                setAnswers((prev) => ({ ...prev, [question.code]: event.target.value }))
              }}
              disabled={loading}
            >
              <option value="">انتخاب کنید…</option>
              {FAMILY_CONTEXT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <PanelBadge
          tone={
            autosave.status === 'error' ? 'critical' : autosave.status === 'saved' ? 'ok' : 'muted'
          }
        >
          {autosave.status === 'saving'
            ? 'در حال ذخیرهٔ خودکار…'
            : autosave.status === 'saved'
              ? 'پیش‌نویس ذخیره شد'
              : autosave.status === 'error'
                ? (autosave.error ?? 'ذخیرهٔ خودکار ناموفق بود.')
                : 'ذخیرهٔ خودکار فعال است'}
        </PanelBadge>
        <Button onClick={saveNow} disabled={loading || answered === 0} data-icon="inline-start">
          <Save />
          ثبت فرم زمینه
        </Button>
      </div>

      {saved && (
        <div role="status" className="panel-note flex items-center gap-2 border-primary/30">
          <CheckCircle2 size={17} />
          فرم زمینهٔ خانواده ثبت شد.
        </div>
      )}

      {saveError && (
        <div
          role="alert"
          className="panel-note flex items-center gap-2 border-destructive/40 text-destructive"
        >
          <TriangleAlert size={17} />
          {saveError}
        </div>
      )}
    </div>
  )
}
