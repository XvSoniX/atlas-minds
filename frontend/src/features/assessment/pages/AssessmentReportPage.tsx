import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { Clock, ShieldCheck } from 'lucide-react'
import { ROUTE_PATHS } from '@/config'
import { AtlasBackground } from '@/components/atlas/AtlasBackground'
import { GlassPanel } from '@/components/atlas/GlassPanel'
import { ReportSummaryCard, type DimensionScore } from '../components/ReportCharts'
import { SessionQualityBanner } from '../components/SessionQualityBanner'
import { ParentReportView } from '../components/ParentReportView'
import { CounselorReportView } from '../components/CounselorReportView'
import { fa } from '../components/format'
import { ASSESSMENT_QUESTIONS } from '../data/questions'
import { request } from '@/features/business/api'
import { fetchWithSilentRefresh, useAuth } from '@/features/auth'
import { ProtectedRoute } from '@/features/auth/guards'
import { responseMessage } from '@/services/api/response-message'
import type { AssessmentReport } from '../types/report'

const DIMS: DimensionScore[] = [
  { key: 'spatial', label: 'استدلال فضایی', score: 72, ci: [62, 81] },
  { key: 'computational', label: 'تفکر محاسباتی', score: 58, ci: [44, 70] },
  { key: 'logic', label: 'منطق', score: 81, ci: [73, 89] },
  { key: 'memory', label: 'حافظه کاری', score: 66, ci: [55, 76] },
  { key: 'attention', label: 'توجه', score: 49, ci: [38, 61] },
]

interface ReportState {
  answers?: Record<string, string>
}

/** Analysis screen, reached after the last question of the test is answered. */
export function AssessmentReportDemoPage() {
  const { state } = useLocation() as { state?: ReportState | null }
  const answered = state?.answers ? Object.keys(state.answers).length : 0
  const total = ASSESSMENT_QUESTIONS.length

  return (
    <div className="assessment-page relative isolate min-h-screen text-foreground" dir="rtl">
      <AtlasBackground />
      <main className="mx-auto w-full max-w-[56rem] space-y-8 p-4 py-10">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">تحلیل کارنامه</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {answered > 0
                ? `نتیجه بر اساس پاسخ به ${fa(answered)} سؤال از ${fa(total)} سؤال آزمون.`
                : 'نمونه‌ی کارنامه تحلیلی؛ برای نتیجه‌ی شخصی، آزمون را کامل کن.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              className="rounded-full bg-card px-4 py-2 text-primary shadow-sm"
              to={ROUTE_PATHS.ASSESSMENT}
            >
              آزمون مجدد
            </Link>
            <Link
              className="rounded-full bg-card px-4 py-2 text-primary shadow-sm"
              to={ROUTE_PATHS.HOME}
            >
              بازگشت به خانه
            </Link>
          </div>
        </header>

        <GlassPanel className="space-y-5 p-6 sm:p-8">
          <h2 className="text-xl font-semibold text-gradient-atlas">کارنامه تحلیلی</h2>
          <SessionQualityBanner quality="INTERPRETABLE" />
          <ReportSummaryCard dimensions={DIMS} />
        </GlassPanel>

        <GlassPanel className="space-y-3 p-6">
          <h3 className="text-lg font-semibold">قدم بعدی</h3>
          <p className="text-sm leading-7 text-muted-foreground">
            کارنامه را با یک مشاور مرور کن تا نقاط قوت و مسیر تمرین بعدی مشخص شود.
          </p>
          <Link
            className="inline-flex rounded-full bg-gradient-to-l from-[var(--atlas-blue)] to-[var(--atlas-turquoise)] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[var(--atlas-blue)]/30"
            to={ROUTE_PATHS.PROFILE}
          >
            رفتن به پروفایل من
          </Link>
        </GlassPanel>
      </main>
    </div>
  )
}

function LiveReportPage() {
  const [params] = useSearchParams()
  const session = params.get('session')
  const { hasRole } = useAuth()

  // Strict role enforcement: parents never access clinical endpoints or counselor content,
  // even if ?clinical=1 is manually added to the URL.
  const canViewClinical = hasRole('COUNSELOR', 'CLINIC_MANAGER', 'ADMIN')

  const [report, setReport] = useState<AssessmentReport | null>(null)
  const [pendingReview, setPendingReview] = useState(false)
  const [pendingMessage, setPendingMessage] = useState('')
  const [error, setError] = useState('')
  const [approving, setApproving] = useState(false)
  const [approveError, setApproveError] = useState('')
  const [approveSuccess, setApproveSuccess] = useState(false)

  useEffect(() => {
    if (!session) return
    let active = true
    setReport(null)
    setError('')
    setPendingReview(false)
    setPendingMessage('')
    setApproveError('')
    setApproveSuccess(false)

    const endpoint = `/api/v1/assessments/${encodeURIComponent(session)}/${
      canViewClinical ? 'clinical-report' : 'report'
    }`

    ;(async () => {
      try {
        const res = await fetchWithSilentRefresh(endpoint, {
          headers: { Accept: 'application/json', 'Accept-Language': 'fa' },
        })
        if (!active) return

        if (res.ok) {
          const data = (await res.json()) as AssessmentReport
          if (active) setReport(data)
          return
        }

        const cloned = res.clone()
        const body = (await cloned.json().catch(() => null)) as Record<string, unknown> | null
        if (!canViewClinical && res.status === 403 && body?.errorCode === 'REPORT_PENDING_CLINICAL_REVIEW') {
          setPendingReview(true)
          setPendingMessage(
            typeof body.detail === 'string' && body.detail.trim()
              ? body.detail
              : 'کارنامه هنوز توسط مشاور بررسی و تأیید نهایی نشده است.',
          )
          return
        }

        const message = await responseMessage(res)
        if (active) setError(message)
      } catch (reason) {
        if (active) {
          setError(reason instanceof Error ? reason.message : 'خطا در دریافت کارنامه')
        }
      }
    })()

    return () => {
      active = false
    }
  }, [session, canViewClinical])

  const handleApprove = async (clinicianNotes: string) => {
    if (!session || !canViewClinical) return
    setApproving(true)
    setApproveError('')
    setApproveSuccess(false)
    try {
      const updated = await request<AssessmentReport>(
        `assessments/${encodeURIComponent(session)}/clinical-report/approve`,
        'POST',
        { clinician_notes: clinicianNotes },
      )
      setReport(updated)
      setApproveSuccess(true)
    } catch (reason) {
      setApproveError(reason instanceof Error ? reason.message : 'ثبت تأیید مشاور ناموفق بود.')
    } finally {
      setApproving(false)
    }
  }

  return (
    <div className="assessment-page relative isolate min-h-screen text-foreground" dir="rtl">
      <AtlasBackground />
      <main className="mx-auto w-full max-w-[68rem] space-y-8 p-4 py-10">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-primary">
              <ShieldCheck className="h-4 w-4" />
              {canViewClinical ? 'پنل تخصصی مشاور و ارزیابی' : 'پورتال خانواده و والدین'}
            </div>
            <h1 className="text-2xl font-bold sm:text-3xl">تحلیل کارنامه شناختی</h1>
            <p className="text-sm text-muted-foreground">
              {report?.school_name || (canViewClinical ? 'گزارش بالینی و اتاق شیشه‌ای' : 'کارنامهٔ تخصصی فرزند')}
            </p>
          </div>
          <Link
            className="rounded-full border border-border/80 bg-card/90 px-5 py-2.5 text-sm font-medium text-primary shadow-sm transition hover:bg-card"
            to="/workspace"
          >
            بازگشت به میز کار
          </Link>
        </header>

        {!session && (
          <GlassPanel className="p-6 text-sm leading-7">
            برای مشاهده کارنامه، یک آزمون تکمیل‌شده را در میز کار انتخاب کنید.
          </GlassPanel>
        )}

        {pendingReview && (
          <GlassPanel className="space-y-4 p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <Clock className="h-6 w-6" />
              </div>
              <div className="space-y-2">
                <h2 className="text-lg font-bold text-foreground">
                  کارنامه در مرحلهٔ بازبینی و تأیید مشاور است
                </h2>
                <p className="text-sm leading-7 text-muted-foreground">{pendingMessage}</p>
                <p className="text-xs leading-6 text-muted-foreground">
                  برای حفظ دقت علمی و ارائهٔ تفسیر درست، تمامی کارنامه‌ها پیش از انتشار برای خانواده توسط مشاور متخصص بررسی و تأیید می‌شوند.
                </p>
              </div>
            </div>
            <div>
              <Link
                className="inline-flex rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm"
                to="/workspace"
              >
                بازگشت به میز کار
              </Link>
            </div>
          </GlassPanel>
        )}

        {error && (
          <GlassPanel className="border-destructive/40 p-6">
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          </GlassPanel>
        )}

        {session && !report && !error && !pendingReview && (
          <GlassPanel className="p-6 text-sm text-muted-foreground">
            در حال دریافت و آماده‌سازی کارنامه…
          </GlassPanel>
        )}

        {report &&
          (canViewClinical ? (
            <CounselorReportView
              report={report}
              onApprove={handleApprove}
              approving={approving}
              approveError={approveError}
              approveSuccess={approveSuccess}
            />
          ) : (
            <ParentReportView report={report} />
          ))}
      </main>
    </div>
  )
}

export function AssessmentReportPage() {
  return (
    <ProtectedRoute>
      <LiveReportPage />
    </ProtectedRoute>
  )
}

export default AssessmentReportPage
