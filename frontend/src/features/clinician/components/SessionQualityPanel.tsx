import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Sparkles, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PanelBadge, PanelSectionTitle } from '@/components/shared'
import { SessionQualityBanner } from '@/features/assessment'
import { clinicianApi } from '../api/clinicianApi'
import { ApiError } from '../api/client'
import {
  CHILD_CHECK_QUESTIONS,
  DISPOSITION_LABEL,
  OBSERVER_EVENTS,
  type ChildCheckAnswer,
  type SessionDisposition,
  type SessionQualityPayload,
} from '../types'

const CHILD_OPTIONS: { value: ChildCheckAnswer; label: string }[] = [
  { value: 'YES', label: 'بله' },
  { value: 'SOMETIMES', label: 'بعضی وقت‌ها' },
  { value: 'NO', label: 'نه' },
]

const DISPOSITIONS: SessionDisposition[] = ['INTERPRETABLE', 'CAUTION', 'INSUFFICIENT']

/** Deterministic, explainable suggestion; the clinician can always override it. */
function suggestDisposition(
  selfReport: Record<string, ChildCheckAnswer>,
  observerEvents: string[],
): SessionDisposition {
  const heavy = observerEvents.filter((event) =>
    ['INTERRUPTION', 'ONLINE_ISSUE', 'DISTRESS', 'GUESSING'].includes(event),
  ).length
  const rough = Object.values(selfReport).filter((answer) => answer === 'NO').length

  if (observerEvents.length >= 3 || heavy >= 2 || rough >= 3) return 'INSUFFICIENT'
  if (observerEvents.length > 0 || rough > 0) return 'CAUTION'
  return 'INTERPRETABLE'
}

export function SessionQualityPanel({ sessionId }: { sessionId: string }) {
  const [selfReport, setSelfReport] = useState<Record<string, ChildCheckAnswer>>({})
  const [observerEvents, setObserverEvents] = useState<string[]>([])
  const [disposition, setDisposition] = useState<SessionDisposition>('INTERPRETABLE')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let alive = true
    clinicianApi
      .sessionQuality(sessionId)
      .then((response) => {
        if (!alive || !response) return
        setSelfReport(response.selfReport)
        setObserverEvents(response.observerEvents)
        setDisposition(response.disposition)
      })
      .catch((cause: unknown) => {
        if (!alive) return
        setError(cause instanceof ApiError ? cause.title : 'دریافت کیفیت نشست ناموفق بود.')
      })
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [sessionId])

  const suggestion = useMemo(
    () => suggestDisposition(selfReport, observerEvents),
    [selfReport, observerEvents],
  )

  const save = async () => {
    setError(undefined)
    const payload: SessionQualityPayload = {
      selfReport,
      observerEvents,
      disposition,
      reasonCodes: observerEvents,
    }
    try {
      await clinicianApi.saveSessionQuality(sessionId, payload)
      setSaved(true)
    } catch (cause) {
      setSaved(false)
      setError(cause instanceof ApiError ? cause.title : 'ثبت کیفیت نشست ناموفق بود.')
    }
  }

  const answered = CHILD_CHECK_QUESTIONS.filter((question) => selfReport[question.code]).length

  return (
    <div className="space-y-4">
      <PanelSectionTitle
        title="کیفیت نشست"
        description="چکاپ سه‌گزینه‌ای کودک و رویدادهای عینی ناظر، وضعیت تفسیرپذیری نشست را تعیین می‌کند."
        actions={
          <PanelBadge tone={answered === CHILD_CHECK_QUESTIONS.length ? 'ok' : 'muted'}>
            {answered} از {CHILD_CHECK_QUESTIONS.length} پاسخ کودک
          </PanelBadge>
        }
      />

      <SessionQualityBanner quality={disposition} />

      <div className="panel-choice-grid" data-columns="2">
        <Button
          variant="outline"
          onClick={() => setDisposition(suggestion)}
          data-icon="inline-start"
          disabled={loading}
        >
          <Sparkles />
          اعمال پیشنهاد سامانه ({DISPOSITION_LABEL[suggestion]})
        </Button>
      </div>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">چکاپ کودک</legend>
        {CHILD_CHECK_QUESTIONS.map((question) => (
          <div key={question.code} className="space-y-2">
            <p className="text-sm leading-7">
              <span dir="ltr" className="font-mono text-xs text-muted-foreground">
                {question.code}
              </span>
              {' — '}
              {question.label}
            </p>
            <div className="panel-choice-grid" data-columns="2">
              {CHILD_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className="panel-choice h-9 min-h-9 py-1 text-sm"
                  aria-pressed={selfReport[question.code] === option.value}
                  onClick={() =>
                    setSelfReport((prev) => ({ ...prev, [question.code]: option.value }))
                  }
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">رویدادهای عینی ناظر</legend>
        <div className="panel-choice-grid" data-columns="2">
          {OBSERVER_EVENTS.map((event) => {
            const active = observerEvents.includes(event.code)
            return (
              <button
                key={event.code}
                type="button"
                className="panel-choice"
                aria-pressed={active}
                onClick={() =>
                  setObserverEvents((prev) =>
                    active ? prev.filter((code) => code !== event.code) : [...prev, event.code],
                  )
                }
              >
                <span className="text-sm">{event.label}</span>
              </button>
            )
          })}
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">وضعیت نهایی نشست</legend>
        <div className="panel-choice-grid" data-columns="2">
          {DISPOSITIONS.map((option) => (
            <button
              key={option}
              type="button"
              className="panel-choice"
              aria-pressed={disposition === option}
              onClick={() => setDisposition(option)}
            >
              <span className="text-sm">{DISPOSITION_LABEL[option]}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <Button
        onClick={save}
        disabled={loading}
        data-icon="inline-start"
        className="gradient-button"
      >
        <CheckCircle2 />
        ثبت کیفیت نشست
      </Button>

      {saved && (
        <div role="status" className="panel-note flex items-center gap-2 border-primary/30">
          <CheckCircle2 size={17} />
          کیفیت نشست ثبت شد.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="panel-note flex items-center gap-2 border-destructive/40 text-destructive"
        >
          <TriangleAlert size={17} />
          {error}
        </div>
      )}
    </div>
  )
}
