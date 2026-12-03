import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Activity, ChevronLeft, FileSignature, Scale, TriangleAlert } from 'lucide-react'
import { PanelCard, PanelHeading, StatCard } from '@/components/shared'
import { useAsync } from '@/hooks'
import { ROUTE_PATHS } from '@/config'
import { clinicianApi } from '../api/clinicianApi'
import type { ApiError } from '../api/client'
import { OrgGate } from '../components/OrgGate'
import {
  REPORT_STATUS_LABEL,
  REVIEW_QUEUE_LABEL,
  type PendingReport,
  type ReviewQueueEntry,
  type ReviewQueueName,
} from '../types'

const faNumber = new Intl.NumberFormat('fa-IR')

const QUEUE_TAG: Record<ReviewQueueName, string> = {
  CRITICAL: 'status-tag critical',
  DISAGREEMENT: 'status-tag disagreement',
  UNREVIEWED: 'status-tag unreviewed',
  REVIEWED: 'status-tag reviewed',
}

const AGE_BAND_TEXT: Record<string, string> = {
  A: '۸–۱۱ سال',
  B: '۱۱–۱۴ سال',
  C: '۱۴–۱۸ سال',
}

type QueueTab = 'ALL' | 'DISAGREEMENT'

function Overview({ orgId }: { orgId: string }) {
  const [tab, setTab] = useState<QueueTab>('ALL')

  const queue = useAsync<ReviewQueueEntry[], ApiError>(
    (signal) => clinicianApi.reviewQueue(orgId, signal),
    [orgId],
  )
  const reports = useAsync<PendingReport[], ApiError>(
    (signal) => clinicianApi.pendingReports(orgId, signal),
    [orgId],
  )

  const entries = useMemo(() => queue.data ?? [], [queue.data])
  const countByQueue = (name: ReviewQueueName) =>
    entries.filter((entry) => entry.queue === name).length

  const visible = useMemo(
    () =>
      entries
        .filter((entry) => (tab === 'ALL' ? true : entry.queue === 'DISAGREEMENT'))
        .slice(0, 4),
    [entries, tab],
  )

  const reviewed = countByQueue('REVIEWED')
  const progress = entries.length > 0 ? Math.round((reviewed / entries.length) * 100) : 0
  const pending = reports.data ?? []
  const critical = countByQueue('CRITICAL')
  const unreviewed = countByQueue('UNREVIEWED')

  return (
    <div className="space-y-5">
      <div className="panel-stats">
        <StatCard
          label="در انتظار داوری"
          value={queue.loading ? '…' : faNumber.format(entries.length - reviewed)}
          icon={Scale}
          tone="blue"
        />
        <StatCard
          label="نیازمند بازبینی"
          value={queue.loading ? '…' : faNumber.format(critical + unreviewed)}
          icon={TriangleAlert}
          tone="purple"
        />
        <StatCard
          label="اختلاف داوران"
          value={queue.loading ? '…' : faNumber.format(countByQueue('DISAGREEMENT'))}
          icon={Activity}
          tone="orange"
        />
        <StatCard
          label="کارنامه آماده امضا"
          value={reports.loading ? '…' : faNumber.format(pending.length)}
          icon={FileSignature}
          tone="green"
        />
      </div>

      {queue.error && (
        <div role="alert" className="panel-note border-destructive/40 text-destructive">
          صف داوری در دسترس نیست: {queue.error.title}
        </div>
      )}
      {reports.error && (
        <div role="alert" className="panel-note border-destructive/40 text-destructive">
          فهرست کارنامه‌ها در دسترس نیست: {reports.error.title}
        </div>
      )}

      <div className="clinician-workspace">
        <PanelCard className="review-panel">
          <div className="panel-header">
            <h2>صف داوری سؤالات</h2>
            <div className="filter-tabs" role="tablist" aria-label="فیلتر صف">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'ALL'}
                className={tab === 'ALL' ? 'selected' : undefined}
                onClick={() => setTab('ALL')}
              >
                همه موارد
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'DISAGREEMENT'}
                className={tab === 'DISAGREEMENT' ? 'selected' : undefined}
                onClick={() => setTab('DISAGREEMENT')}
              >
                اختلاف نظر
              </button>
            </div>
          </div>

          {queue.loading ? (
            <p className="empty-state">در حال خواندن صف داوری…</p>
          ) : visible.length === 0 ? (
            <p className="empty-state">
              {tab === 'DISAGREEMENT'
                ? 'گویه‌ای با اختلاف داوران در صف نیست.'
                : 'صف داوری خالی است.'}
            </p>
          ) : (
            <div className="review-list">
              {visible.map((entry) => (
                <article className="review-item" key={`${entry.kind}:${entry.targetId}`}>
                  <div className="review-content">
                    <span className="review-title">{entry.prompt}</span>
                    {entry.options.length > 0 && (
                      <div className="review-options">
                        {entry.options.slice(0, 2).map((option, index) => (
                          <span key={`${index}-${option}`}>{option}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="age-tag">
                    {entry.ageBand ? (AGE_BAND_TEXT[entry.ageBand] ?? entry.ageBand) : 'نامشخص'}
                  </span>
                  <span className={QUEUE_TAG[entry.queue]}>{REVIEW_QUEUE_LABEL[entry.queue]}</span>
                  <Link
                    className="review-button"
                    to={`${ROUTE_PATHS.CLINICIAN_REVIEWS}/${entry.kind}/${encodeURIComponent(entry.targetId)}`}
                  >
                    بررسی سؤال
                    <ChevronLeft size={16} aria-hidden />
                  </Link>
                </article>
              ))}
            </div>
          )}
        </PanelCard>

        <PanelCard className="today-panel">
          <div className="panel-header">
            <h2>کارهای امروز</h2>
          </div>

          <div
            className="progress-circle"
            role="img"
            aria-label={`${faNumber.format(progress)} درصد از صف داوری بازبینی شده است`}
            style={{
              background: `conic-gradient(from 200deg, #6d5cf0 0%, #38b6e8 ${progress}%, #cfd8f7 ${progress}%)`,
            }}
          >
            <div>
              <span>
                <strong>{faNumber.format(progress)}٪</strong>
                <span>پیشرفت امروز</span>
              </span>
            </div>
          </div>

          <hr />

          <div className="task-list">
            <Link
              className="task-item"
              data-done={critical === 0}
              to={ROUTE_PATHS.CLINICIAN_REVIEWS}
            >
              <span>بررسی گویه‌های بحرانی</span>
              <span>{faNumber.format(critical)}</span>
            </Link>
            <Link
              className="task-item"
              data-done={pending.length === 0}
              to={ROUTE_PATHS.CLINICIAN_REPORTS}
            >
              <span>بازبینی کارنامه‌ها</span>
              <span>{faNumber.format(pending.length)}</span>
            </Link>
            <Link
              className="task-item"
              data-done={unreviewed === 0}
              to={ROUTE_PATHS.CLINICIAN_REVIEWS}
            >
              <span>گویه‌های بازبینی‌نشده</span>
              <span>{faNumber.format(unreviewed)}</span>
            </Link>
          </div>

          <Link className="all-tasks" to={ROUTE_PATHS.CLINICIAN_REVIEWS}>
            مشاهده همه کارها
            <ChevronLeft size={15} aria-hidden />
          </Link>
        </PanelCard>
      </div>

      <PanelCard className="reports-panel">
        <div className="panel-header">
          <h2>آخرین کارنامه‌ها</h2>
          <Link className="all-tasks" to={ROUTE_PATHS.CLINICIAN_REPORTS}>
            همه کارنامه‌ها
            <ChevronLeft size={15} aria-hidden />
          </Link>
        </div>

        <div className="report-table">
          <div className="report-row report-head">
            <span>آزمون‌دهنده</span>
            <span>شناسه</span>
            <span>وضعیت</span>
            <span>عملیات</span>
          </div>
          {pending.slice(0, 5).map((report) => (
            <div className="report-row" key={report.id}>
              <span>آزمون‌دهنده</span>
              <span dir="ltr">{report.examineePseudonymId}</span>
              <span>
                <span
                  className={report.status === 'SIGNED_BY_CLINICIAN' ? 'report-status' : 'age-tag'}
                >
                  {REPORT_STATUS_LABEL[report.status]}
                </span>
              </span>
              <Link to={ROUTE_PATHS.CLINICIAN_REPORTS}>
                مشاهده کارنامه
                <ChevronLeft size={14} aria-hidden />
              </Link>
            </div>
          ))}
          {!reports.loading && pending.length === 0 && (
            <p className="empty-state">کارنامه‌ای در انتظار امضا نیست.</p>
          )}
        </div>
      </PanelCard>
    </div>
  )
}

export default function ClinicianHomePage() {
  return (
    <div className="panel-page" dir="rtl">
      <PanelHeading
        title="میزکار مشاور"
        description="داوری، ارزیابی کیفیت نشست و بازبینی کارنامه‌ها"
      />
      <OrgGate>{(orgId) => <Overview orgId={orgId} />}</OrgGate>
    </div>
  )
}
