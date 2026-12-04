import { useState } from 'react'
import { CheckCircle2, Save, Send, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AGE_BAND_TEXT, PanelBadge, PanelSectionTitle, dimensionLabel } from '@/components/shared'
import { clinicianApi } from '../api/clinicianApi'
import { ApiError } from '../api/client'
import { useAutosave } from '../hooks/useAutosave'
import {
  ACTION_LABEL,
  EMPTY_ITEM_REVIEW,
  RELEVANCE_LABEL,
  type ItemReviewPayload,
  type RelevanceScore,
  type ReviewQueueEntry,
  type ReviewStatus,
  type SuggestedAction,
} from '../types'

const RELEVANCE_SCORES: RelevanceScore[] = [1, 2, 3, 4]

interface Props {
  orgId: string
  entry: ReviewQueueEntry
  onSaved: (revision: number, status: ReviewStatus) => void
  onConflict: () => void
}

export function ItemReviewForm({ orgId, entry, onSaved, onConflict }: Props) {
  const [payload, setPayload] = useState<ItemReviewPayload>(
    entry.myReview?.payload ?? EMPTY_ITEM_REVIEW,
  )
  const [revision, setRevision] = useState(entry.myReview?.revision ?? 0)
  const [status, setStatus] = useState<ReviewStatus>(entry.myReview?.status ?? 'DRAFT')
  const [error, setError] = useState<string>()
  const [conflict, setConflict] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [justSubmitted, setJustSubmitted] = useState(false)

  const update = (patch: Partial<ItemReviewPayload>) => {
    setPayload((prev) => ({ ...prev, ...patch }))
    // Editing a submitted review reopens it as a draft, as required by the review workflow.
    setStatus((prev) => (prev === 'SUBMITTED' ? 'DRAFT' : prev))
    setJustSubmitted(false)
    setConflict(false)
  }

  const autosave = useAutosave<ItemReviewPayload>({
    payload,
    enabled: !submitting && status === 'DRAFT',
    save: async (draft) => {
      const response = await clinicianApi.saveReview(entry.kind, entry.targetId, {
        orgId,
        targetVersion: entry.targetVersion,
        status: 'DRAFT',
        revision,
        payload: draft,
      })
      setRevision(response.revision)
      onSaved(response.revision, 'DRAFT')
    },
  })

  const submitFinal = async () => {
    setSubmitting(true)
    setError(undefined)
    try {
      const response = await clinicianApi.saveReview(entry.kind, entry.targetId, {
        orgId,
        targetVersion: entry.targetVersion,
        status: 'SUBMITTED',
        revision,
        payload,
      })
      setRevision(response.revision)
      setStatus('SUBMITTED')
      setJustSubmitted(true)
      setConflict(false)
      onSaved(response.revision, 'SUBMITTED')
    } catch (cause) {
      if (cause instanceof ApiError && cause.isConflict) {
        setConflict(true)
        onConflict()
      } else {
        setError(cause instanceof ApiError ? cause.title : 'ثبت نهایی انجام نشد. دوباره تلاش کنید.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const autosaveLabel: Record<typeof autosave.status, string> = {
    idle: 'پیش‌نویس بدون تغییر',
    saving: 'در حال ذخیرهٔ پیش‌نویس…',
    saved: `پیش‌نویس ذخیره شد${autosave.savedAt ? ` — ${autosave.savedAt.toLocaleTimeString('fa-IR')}` : ''}`,
    error: autosave.error ?? 'ذخیرهٔ خودکار ناموفق بود.',
  }

  return (
    <div className="space-y-5">
      <PanelSectionTitle
        title={entry.itemCode ? `گویهٔ ${entry.itemCode}` : 'کارت داوری'}
        description="یکی از سه تصمیم داوری را انتخاب کنید؛ برای نیاز به بازبینی، دلیل اصلاح را بنویسید."
        actions={
          <>
            <PanelBadge
              tone={
                entry.queue === 'CRITICAL'
                  ? 'critical'
                  : entry.queue === 'DISAGREEMENT'
                    ? 'warning'
                    : 'info'
              }
            >
              {entry.queue === 'CRITICAL'
                ? 'صف بحرانی'
                : entry.queue === 'DISAGREEMENT'
                  ? 'اختلاف داوران'
                  : entry.queue === 'REVIEWED'
                    ? 'بازبینی‌شده'
                    : 'بازبینی‌نشده'}
            </PanelBadge>
            <PanelBadge tone={status === 'SUBMITTED' ? 'ok' : 'muted'}>
              {status === 'SUBMITTED' ? 'ثبت نهایی' : 'پیش‌نویس'}
            </PanelBadge>
            <PanelBadge tone={entry.reviewStatus === 'ACCEPTED' ? 'ok' : entry.reviewStatus === 'REJECTED' ? 'critical' : 'warning'}>
              {entry.reviewStatus === 'ACCEPTED' ? 'تأییدشده برای آزمون' : entry.reviewStatus === 'NEEDS_REVISION' ? 'نیازمند بازبینی' : entry.reviewStatus === 'REJECTED' ? 'ردشده' : 'در انتظار تصمیم'}
            </PanelBadge>
          </>
        }
      />

      <div className="panel-note space-y-3">
        <p className="text-base leading-8 text-foreground">{entry.prompt}</p>
        {entry.options.length > 0 && (
          <ul className="grid gap-1.5">
            {entry.options.map((option, index) => (
              <li key={`${option}-${index}`} className="flex items-start gap-2 text-sm">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary/60" aria-hidden />
                {option}
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
          {entry.dimension && (
            <PanelBadge tone="info">{dimensionLabel(entry.dimension)}</PanelBadge>
          )}
          {entry.ageBand && (
            <PanelBadge tone="muted">{AGE_BAND_TEXT[entry.ageBand] ?? entry.ageBand}</PanelBadge>
          )}
          <PanelBadge tone="muted">نسخهٔ {entry.targetVersion}</PanelBadge>
          {typeof entry.cvi === 'number' && (
            <PanelBadge tone={entry.cvi >= 0.78 ? 'ok' : entry.cvi >= 0.6 ? 'warning' : 'critical'}>
              CVI {Math.round(entry.cvi * 100)}٪
            </PanelBadge>
          )}
          {typeof entry.reviewerCount === 'number' && entry.reviewerCount > 0 && (
            <PanelBadge tone="muted">{entry.reviewerCount} داور</PanelBadge>
          )}
        </div>
      </div>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">ارتباط گویه با سازه</legend>
        <div className="panel-choice-grid" data-columns="2">
          {RELEVANCE_SCORES.map((score) => (
            <button
              key={score}
              type="button"
              className="panel-choice"
              aria-pressed={payload.relevance === score}
              onClick={() => update({ relevance: score })}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full border border-current text-xs font-bold">
                {score}
              </span>
              <span className="text-sm">{RELEVANCE_LABEL[score]}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-[var(--primary)]"
          checked={payload.outOfScope}
          onChange={(event) => update({ outOfScope: event.target.checked })}
        />
        این گویه بیرون از تخصص من است (از مخرج محاسبهٔ CVI حذف می‌شود)
      </label>

      <label className="panel-field">
        <span>اقدام پیشنهادی</span>
        <select
          value={payload.suggestedAction}
          onChange={(event) => update({ suggestedAction: event.target.value as SuggestedAction, note: '' })}
        >
          {Object.entries(ACTION_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      {payload.suggestedAction === 'NEEDS_REVISION' && <label className="panel-field">
        <span>اصلاح موردنیاز</span>
        <textarea required value={payload.note} onChange={(event) => update({ note: event.target.value })}
          placeholder="دقیقاً توضیح دهید چه چیزی باید اصلاح شود…" />
      </label>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <PanelBadge
          tone={
            autosave.status === 'error' ? 'critical' : autosave.status === 'saved' ? 'ok' : 'muted'
          }
        >
          {autosaveLabel[autosave.status]}
        </PanelBadge>
        <Button
          onClick={submitFinal}
          disabled={submitting || payload.outOfScope || (payload.suggestedAction === 'NEEDS_REVISION' && !payload.note.trim())}
          data-icon="inline-start"
          className="gradient-button"
        >
          <Send />
          {submitting ? 'در حال ثبت…' : 'ثبت نهایی داوری'}
        </Button>
      </div>

      {payload.outOfScope && (
        <p className="text-xs text-muted-foreground">
          برای ثبت نهایی، گزینهٔ «بیرون از تخصص» را بردارید یا از صف انصراف دهید.
        </p>
      )}

      {conflict && (
        <div
          role="alert"
          className="panel-note flex items-start gap-2 border-amber-400/50 text-amber-700 dark:text-amber-300"
        >
          <TriangleAlert size={17} className="mt-1 shrink-0" />
          <span>
            این گویه توسط داور دیگری هم‌زمان تغییر کرده است (تعارض نسخه). کارت به‌روزرسانی شد؛
            تغییرات خود را دوباره بررسی و ثبت کنید.
          </span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="panel-note flex items-start gap-2 border-destructive/40 text-destructive"
        >
          <TriangleAlert size={17} className="mt-1 shrink-0" />
          {error}
        </div>
      )}

      {justSubmitted && (
        <div
          role="status"
          className="panel-note flex items-center gap-2 border-primary/30 text-foreground"
        >
          <CheckCircle2 size={17} />
          داوری نهایی ثبت شد.
        </div>
      )}

      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Save size={14} />
        پیش‌نویس با ۱.۱ ثانیه تأخیر به‌صورت خودکار ذخیره می‌شود.
      </p>
    </div>
  )
}
