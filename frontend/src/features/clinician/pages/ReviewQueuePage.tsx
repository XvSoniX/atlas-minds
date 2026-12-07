import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import {
  Activity,
  ChevronLeft,
  ClipboardList,
  CircleCheck,
  Inbox,
  Search,
  TriangleAlert,
  X,
} from 'lucide-react'
import { PanelCard, PanelHeading, PanelState, StatCard, dimensionLabel } from '@/components/shared'
import { useAsync } from '@/hooks'
import { clinicianApi } from '../api/clinicianApi'
import type { ApiError } from '../api/client'
import { ItemReviewForm } from '../components/ItemReviewForm'
import { OrgGate } from '../components/OrgGate'
import {
  EMPTY_ITEM_REVIEW,
  REVIEW_QUEUE_LABEL,
  REVIEW_QUEUE_ORDER,
  type ReviewQueueEntry,
  type ReviewQueueName,
  type ReviewStatus,
} from '../types'

const faNumber = new Intl.NumberFormat('fa-IR')
const AGE_GROUPS = [
  { id: 'A', title: 'دبستان', min: 8, max: 12 },
  { id: 'B', title: 'متوسطه اول', min: 12, max: 14 },
  { id: 'C', title: 'متوسطه دوم', min: 14, max: 18 },
] as const
type AgeFilter = 'ALL' | (typeof AGE_GROUPS)[number]['id']
export const matchesAge = (entry: ReviewQueueEntry, age: AgeFilter) => {
  if (age === 'ALL') return true
  return entry.ageBand === age
}

const QUEUE_TAG: Record<ReviewQueueName, string> = {
  CRITICAL: 'status-tag critical',
  DISAGREEMENT: 'status-tag disagreement',
  UNREVIEWED: 'status-tag unreviewed',
  REVIEWED: 'status-tag reviewed',
}

function ReviewWorkspace({ orgId }: { orgId: string }) {
  const navigate = useNavigate()
  const { kind, targetId } = useParams<{ kind?: string; targetId?: string }>()

  const [filter, setFilter] = useState<'ALL' | ReviewQueueName>('ALL')
  const [ageFilter, setAgeFilter] = useState<AgeFilter>('A')
  const [search, setSearch] = useState('')
  const [patches, setPatches] = useState<
    Record<string, { status: ReviewStatus; revision: number }>
  >({})

  const { data, error, loading, reload } = useAsync<ReviewQueueEntry[], ApiError>(
    (signal) => clinicianApi.reviewQueue(orgId, signal),
    [orgId],
  )

  // Local echo of just-saved revisions, so the list badges update without refetching the queue.
  const entries = useMemo(
    () =>
      (data ?? []).map((entry) => {
        const patch = patches[`${entry.kind}:${entry.targetId}`]
        if (!patch) return entry
        return {
          ...entry,
          myReview: {
            status: patch.status,
            revision: patch.revision,
            payload: entry.myReview?.payload ?? EMPTY_ITEM_REVIEW,
          },
        }
      }),
    [data, patches],
  )

  const selected = useMemo(
    () => entries.find((entry) => entry.kind === kind && entry.targetId === targetId && matchesAge(entry, ageFilter)) ?? null,
    [entries, kind, targetId, ageFilter],
  )

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return entries.filter((entry) => {
      if (filter !== 'ALL' && entry.queue !== filter) return false
      if (!matchesAge(entry, ageFilter)) return false
      if (!needle) return true
      return (
        entry.prompt.toLowerCase().includes(needle) ||
        entry.targetId.toLowerCase().includes(needle) ||
        (entry.itemCode ?? '').toLowerCase().includes(needle)
      )
    })
  }, [entries, filter, ageFilter, search])

  const grouped = useMemo(
    () =>
      REVIEW_QUEUE_ORDER.map((queue) => ({
        queue,
        items: visible.filter((entry) => entry.queue === queue),
      })).filter((group) => group.items.length > 0),
    [visible],
  )

  const patchEntry = (target: ReviewQueueEntry, revision: number, status: ReviewStatus) => {
    setPatches((prev) => ({
      ...prev,
      [`${target.kind}:${target.targetId}`]: { status, revision },
    }))
  }

  const counts = useMemo(() => {
    const base: Record<ReviewQueueName, number> = {
      CRITICAL: 0,
      DISAGREEMENT: 0,
      UNREVIEWED: 0,
      REVIEWED: 0,
    }
    entries.filter((entry) => matchesAge(entry, ageFilter)).forEach((entry) => {
      base[entry.queue] += 1
    })
    return base
  }, [entries, ageFilter])

  return (
    <div className="space-y-6">
      <div className="panel-stats">
        <StatCard
          label={REVIEW_QUEUE_LABEL.CRITICAL}
          value={loading ? '…' : faNumber.format(counts.CRITICAL)}
          icon={TriangleAlert}
          tone="orange"
        />
        <StatCard
          label={REVIEW_QUEUE_LABEL.DISAGREEMENT}
          value={loading ? '…' : faNumber.format(counts.DISAGREEMENT)}
          icon={Activity}
          tone="purple"
        />
        <StatCard
          label={REVIEW_QUEUE_LABEL.UNREVIEWED}
          value={loading ? '…' : faNumber.format(counts.UNREVIEWED)}
          icon={ClipboardList}
          tone="blue"
        />
        <StatCard
          label={REVIEW_QUEUE_LABEL.REVIEWED}
          value={loading ? '…' : faNumber.format(counts.REVIEWED)}
          icon={CircleCheck}
          tone="teal"
        />
      </div>

      <div className="panel-split">
        <PanelCard className="panel-split-aside review-panel">
          <div className="panel-header">
            <div>
              <h2>صف داوری</h2>
              <p>فیلتر رده سنی، وضعیت و جست‌وجو در گویه‌ها</p>
            </div>
            <span className="age-tag">{faNumber.format(visible.length)} گویه</span>
          </div>

          <div className="queue-toolbar">
            <details className="age-filter-accordion" open>
              <summary>رده سنی سؤال‌ها <span>{ageFilter === 'ALL' ? 'همه سنین' : AGE_GROUPS.find((group) => group.id === ageFilter)?.title}</span></summary>
              <div className="age-filter-options" role="group" aria-label="فیلتر رده سنی سؤال‌ها">
                {AGE_GROUPS.map((group) => <button key={group.id} type="button" className={ageFilter === group.id ? 'selected' : undefined} aria-pressed={ageFilter === group.id} onClick={() => setAgeFilter(group.id)}>{group.title} ({faNumber.format(group.min)}–{faNumber.format(group.max)} سال) · {faNumber.format(entries.filter((entry) => matchesAge(entry, group.id)).length)}</button>)}
                <button type="button" className={ageFilter === 'ALL' ? 'selected' : undefined} aria-pressed={ageFilter === 'ALL'} onClick={() => setAgeFilter('ALL')}>همه رده‌ها · {faNumber.format(entries.length)}</button>
              </div>
            </details>
            <label className="queue-search">
              <Search size={18} aria-hidden />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="جستوجو در متن یا کد گویه…"
                aria-label="جستوجو در صف داوری"
              />
              {search && (
                <button type="button" aria-label="پاک کردن جست‌وجو" onClick={() => setSearch('')}>
                  <X size={16} aria-hidden />
                </button>
              )}
            </label>
            <div className="filter-tabs">
              <button
                type="button"
                className={filter === 'ALL' ? 'selected' : undefined}
                aria-pressed={filter === 'ALL'}
                onClick={() => setFilter('ALL')}
              >
                همه ({faNumber.format(Object.values(counts).reduce((sum, count) => sum + count, 0))})
              </button>
              {REVIEW_QUEUE_ORDER.map((queue) => (
                <button
                  key={queue}
                  type="button"
                  className={filter === queue ? 'selected' : undefined}
                  aria-pressed={filter === queue}
                  onClick={() => setFilter(queue)}
                >
                  {REVIEW_QUEUE_LABEL[queue]} ({faNumber.format(counts[queue])})
                </button>
              ))}
            </div>
          </div>

          <PanelState
            loading={loading}
            error={error}
            onRetry={reload}
            isEmpty={!loading && !error && visible.length === 0}
            emptyTitle="صف داوری خالی است"
            emptyHint="برای این رده سنی و وضعیت، گویه‌ای پیدا نشد. فیلترها را تغییر دهید."
            icon={Inbox}
          >
            <div className="review-list">
              {grouped.map(({ queue, items }) => (
                <div key={queue} className="space-y-2">
                  <p className="flex items-center gap-2 px-1 text-xs font-semibold text-muted-foreground">
                    {REVIEW_QUEUE_LABEL[queue]}
                    <span className="tabular-nums">({faNumber.format(items.length)})</span>
                  </p>
                  {items.map((entry) => {
                    const isCurrent = entry.kind === kind && entry.targetId === targetId
                    return (
                      <button
                        key={`${entry.kind}:${entry.targetId}`}
                        type="button"
                        aria-current={isCurrent}
                        className="review-item"
                        onClick={() =>
                          navigate(
                            `/clinician/reviews/${entry.kind}/${encodeURIComponent(entry.targetId)}`,
                          )
                        }
                      >
                        <span className="review-content">
                          <span className="review-title line-clamp-2">{entry.prompt}</span>
                          <span className="review-meta">
                            <span className={QUEUE_TAG[entry.queue]}>
                              {REVIEW_QUEUE_LABEL[entry.queue]}
                            </span>
                            {entry.itemCode && <span className="age-tag">{entry.itemCode}</span>}
                            {entry.reviewStatus && <span className="age-tag">{entry.reviewStatus === 'ACCEPTED' ? 'تأییدشده' : entry.reviewStatus === 'NEEDS_REVISION' ? 'نیازمند بازبینی' : entry.reviewStatus === 'REJECTED' ? 'ردشده' : 'در انتظار تصمیم'}</span>}
                            {entry.dimension && (
                              <span className="age-tag">{dimensionLabel(entry.dimension)}</span>
                            )}
                            {entry.myReview && (
                              <span className="age-tag">
                                {entry.myReview.status === 'SUBMITTED' ? 'ثبتشده' : 'پیشنویس'}
                              </span>
                            )}
                          </span>
                        </span>
                        <ChevronLeft className="review-chevron" size={16} aria-hidden />
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          </PanelState>
        </PanelCard>

        <PanelCard className="panel-split-main">
          {selected ? (
            <ItemReviewForm
              orgId={orgId}
              key={`${selected.kind}:${selected.targetId}:${selected.targetVersion}`}
              entry={selected}
              onSaved={(revision, status) => {
                patchEntry(selected, revision, status)
                if (status === 'SUBMITTED') {
                  const isUnreviewed = (item: ReviewQueueEntry) =>
                    !(item.kind === selected.kind && item.targetId === selected.targetId) &&
                    item.myReview?.status !== 'SUBMITTED'
                  const currentIndex = visible.findIndex(
                    (item) => item.kind === selected.kind && item.targetId === selected.targetId,
                  )
                  const ordered = currentIndex >= 0
                    ? [...visible.slice(currentIndex + 1), ...visible.slice(0, currentIndex)]
                    : visible
                  const next = ordered.find(isUnreviewed) ?? entries.find(isUnreviewed)
                  reload()
                  if (next) {
                    navigate(`/clinician/reviews/${next.kind}/${encodeURIComponent(next.targetId)}`)
                  }
                }
              }}
              onConflict={reload}
            />
          ) : (
            <PanelState
              isEmpty
              emptyTitle="یک گویه را انتخاب کنید"
              emptyHint="از فهرست کنار، گویهای را برای داوری باز کنید."
              icon={ClipboardList}
            />
          )}
        </PanelCard>
      </div>
    </div>
  )
}

export default function ReviewQueuePage() {
  return (
    <div className="panel-page" dir="rtl">
      <PanelHeading
        eyebrow="consulting-service"
        title="داوری سؤالات"
        description="صفهای بحرانی و اختلاف داوران، ثبت پیشنویس خودکار و ثبت نهایی با کنترل نسخه."
      />
      <OrgGate>{(orgId) => <ReviewWorkspace orgId={orgId} />}</OrgGate>
    </div>
  )
}
