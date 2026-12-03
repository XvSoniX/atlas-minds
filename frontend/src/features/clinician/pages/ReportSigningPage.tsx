import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { CheckCircle2, FileSignature, FileText, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  PanelBadge,
  PanelCard,
  PanelHeading,
  PanelSectionTitle,
  PanelState,
} from '@/components/shared'
import { useAsync } from '@/hooks'
import { formatFaDate } from '@/lib/fa-date'
import { clinicianApi } from '../api/clinicianApi'
import { ApiError } from '../api/client'
import { OrgGate } from '../components/OrgGate'
import { REPORT_STATUS_LABEL, type PendingReport } from '../types'

function ReportWorkspace({ orgId }: { orgId: string }) {
  const { data, error, loading, reload } = useAsync<PendingReport[], ApiError>(
    (signal) => clinicianApi.pendingReports(orgId, signal),
    [orgId],
  )

  const [selectedId, setSelectedId] = useState<string>()
  const [signedIds, setSignedIds] = useState<string[]>([])
  const [notes, setNotes] = useState('')
  const [narrative, setNarrative] = useState('')
  const [signing, setSigning] = useState(false)
  const [signedId, setSignedId] = useState<string>()
  const [signError, setSignError] = useState<string>()

  // Signed reports are echoed locally so the list reflects the signature without a refetch.
  const reports = useMemo(
    () =>
      (data ?? []).map((report) =>
        signedIds.includes(report.id)
          ? { ...report, status: 'SIGNED_BY_CLINICIAN' as const }
          : report,
      ),
    [data, signedIds],
  )

  const activeId =
    selectedId ?? reports.find((report) => report.status !== 'SIGNED_BY_CLINICIAN')?.id
  const selected = reports.find((report) => report.id === activeId) ?? null

  const sign = async () => {
    if (!selected) return
    setSigning(true)
    setSignError(undefined)
    try {
      await clinicianApi.signReport(selected.id, {
        clinicianNotes: notes,
        editedNarrative: narrative.trim() || null,
      })
      setSignedId(selected.id)
      setSignedIds((prev) => [...prev, selected.id])
      setNotes('')
      setNarrative('')
    } catch (cause) {
      setSignError(cause instanceof ApiError ? cause.title : 'امضای کارنامه ناموفق بود.')
    } finally {
      setSigning(false)
    }
  }

  return (
    <div className="panel-split">
      <PanelCard className="panel-split-aside">
        <PanelState
          loading={loading}
          error={error}
          onRetry={reload}
          isEmpty={!loading && !error && reports.length === 0}
          emptyTitle="کارنامه‌ای در انتظار امضا نیست"
          emptyHint="پس از تکمیل آزمون و تولید کارنامه، این فهرست پر می‌شود."
          icon={FileText}
        >
          <div className="panel-list">
            {reports.map((report) => (
              <button
                key={report.id}
                type="button"
                className="panel-list-item"
                aria-current={report.id === activeId}
                onClick={() => {
                  setSelectedId(report.id)
                  setSignedId(undefined)
                  setSignError(undefined)
                }}
              >
                <span className="panel-list-title" dir="ltr">
                  {report.examineePseudonymId}
                </span>
                <span className="panel-list-meta">
                  <PanelBadge tone={report.status === 'SIGNED_BY_CLINICIAN' ? 'ok' : 'warning'}>
                    {REPORT_STATUS_LABEL[report.status]}
                  </PanelBadge>
                  {report.createdAt && <span>{formatFaDate(report.createdAt)}</span>}
                </span>
              </button>
            ))}
          </div>
        </PanelState>
      </PanelCard>

      <PanelCard className="panel-split-main">
        {selected ? (
          <div className="space-y-4">
            <PanelSectionTitle
              icon={FileSignature}
              title="بازبینی و امضای کارنامه"
              description="پس از امضا، کارنامه برای والد منتشر می‌شود؛ پیش از آن قابل ویرایش است."
              actions={
                <PanelBadge tone={selected.status === 'SIGNED_BY_CLINICIAN' ? 'ok' : 'warning'}>
                  {REPORT_STATUS_LABEL[selected.status]}
                </PanelBadge>
              }
            />

            <div className="panel-note space-y-1">
              <p dir="ltr" className="text-xs text-muted-foreground">
                report: {selected.id}
              </p>
              <p dir="ltr" className="text-xs text-muted-foreground">
                session: {selected.sessionId}
              </p>
              {selected.summary && <p className="pt-2 leading-8">{selected.summary}</p>}
              <Link
                to={`/clinician/sessions/${selected.sessionId}`}
                className="inline-flex pt-2 text-xs font-semibold text-primary"
              >
                مشاهدهٔ زمینهٔ خانواده و کیفیت نشست
              </Link>
            </div>

            <label className="panel-field">
              <span>یادداشت بالینی</span>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="نکات تفسیری، محدودیت‌ها و توصیه‌های پیگیری…"
              />
            </label>

            <label className="panel-field">
              <span>ویرایش روایت کارنامه (اختیاری)</span>
              <textarea
                value={narrative}
                onChange={(event) => setNarrative(event.target.value)}
                placeholder="در صورت نیاز، متن نهایی کارنامه را بازنویسی کنید."
              />
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                onClick={sign}
                disabled={signing || selected.status === 'SIGNED_BY_CLINICIAN'}
                data-icon="inline-start"
                className="panel-primary-button"
              >
                <FileSignature />
                {selected.status === 'SIGNED_BY_CLINICIAN'
                  ? 'امضاشده'
                  : signing
                    ? 'در حال امضا…'
                    : 'امضای نهایی کارنامه'}
              </Button>
              {signedId === selected.id && (
                <span role="status" className="flex items-center gap-2 text-sm text-foreground">
                  <CheckCircle2 size={16} />
                  کارنامه امضا شد.
                </span>
              )}
            </div>

            {signError && (
              <div
                role="alert"
                className="panel-note flex items-center gap-2 border-destructive/40 text-destructive"
              >
                <TriangleAlert size={17} />
                {signError}
              </div>
            )}
          </div>
        ) : (
          <PanelState
            isEmpty
            emptyTitle="یک کارنامه را انتخاب کنید"
            emptyHint="برای ثبت یادداشت و امضای نهایی، از فهرست کنار یک کارنامه را باز کنید."
            icon={FileText}
          />
        )}
      </PanelCard>
    </div>
  )
}

export default function ReportSigningPage() {
  return (
    <div className="panel-page" dir="rtl">
      <PanelHeading
        eyebrow="consulting-service"
        title="بازبینی و امضای کارنامه"
        description="چرخهٔ HITL: تا زمانی که کارنامه به دست مشاور امضا نشود، برای والد منتشر نمی‌شود."
      />
      <OrgGate>{(orgId) => <ReportWorkspace orgId={orgId} />}</OrgGate>
    </div>
  )
}
