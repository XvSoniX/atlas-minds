import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { ROUTE_PATHS } from '@/config'
import { AtlasBackground } from '@/components/atlas/AtlasBackground'
import { GlassPanel } from '@/components/atlas/GlassPanel'
import { ReportSummaryCard, type DimensionScore } from '../components/ReportCharts'
import { SessionQualityBanner } from '../components/SessionQualityBanner'
import { fa } from '../components/format'
import { ASSESSMENT_QUESTIONS } from '../data/questions'
import { request } from '@/features/business/api'
import { ProtectedRoute } from '@/features/auth/guards'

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

interface LiveReport {
  school_name: string | null; total_answered_questions: number; general_summary: string
  quality_status: string; recommendations: string[]
  ability_overview: { dimension_code: string; dimension_name: string; percentile_rank: number; evidence_count: number }[]
}

function LiveReportPage() {
  const [params] = useSearchParams()
  const session = params.get('session')
  const clinical = params.get('clinical') === '1'
  const [report, setReport] = useState<LiveReport | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!session) return
    let active = true
    request<LiveReport>(`assessments/${encodeURIComponent(session)}/${clinical ? 'clinical-report' : 'report'}`).then((data) => { if (active) setReport(data) }).catch((reason: Error) => { if (active) setError(reason.message) })
    return () => { active = false }
  }, [session, clinical])
  return <div className="assessment-page relative isolate min-h-screen text-foreground" dir="rtl"><AtlasBackground /><main className="mx-auto w-full max-w-[56rem] space-y-8 p-4 py-10"><header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">تحلیل کارنامه</h1><p className="mt-1 text-sm text-muted-foreground">{report?.school_name || 'کارنامه فرزند'}</p></div><Link className="rounded-full bg-card px-4 py-2 text-primary shadow-sm" to="/workspace">بازگشت به میز کار</Link></header>
    {!session && <GlassPanel className="p-6">برای مشاهده کارنامه، یک آزمون تکمیل‌شده را در میز کار انتخاب کنید.</GlassPanel>}
    {error && <GlassPanel className="p-6"><p role="alert">{error}</p></GlassPanel>}
    {session && !report && !error && <GlassPanel className="p-6">در حال دریافت کارنامه…</GlassPanel>}
    {report && <><GlassPanel className="space-y-5 p-6 sm:p-8"><h2 className="text-xl font-semibold text-gradient-atlas">کارنامه تحلیلی</h2><p>{report.general_summary}</p><p>تعداد پاسخ‌ها: {fa(report.total_answered_questions)}</p><div className="grid gap-3 sm:grid-cols-2">{report.ability_overview.map((dimension) => <div className="rounded-2xl bg-white/60 p-4" key={dimension.dimension_code}><strong>{dimension.dimension_name}</strong><p>رتبه درصدی: {fa(dimension.percentile_rank)}</p><p>تعداد شواهد: {fa(dimension.evidence_count)}</p></div>)}</div></GlassPanel>{report.recommendations.length > 0 && <GlassPanel className="space-y-3 p-6"><h3 className="font-semibold">پیشنهادها</h3>{report.recommendations.map((item, index) => <p key={index}>{item}</p>)}</GlassPanel>}</>}
  </main></div>
}

export function AssessmentReportPage() { return <ProtectedRoute><LiveReportPage /></ProtectedRoute> }

export default AssessmentReportPage
