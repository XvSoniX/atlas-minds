import { useState } from 'react'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileSearch,
  FlaskConical,
  Layers,
  Lock,
  Microscope,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react'
import { GlassPanel } from '@/components/atlas/GlassPanel'
import { fa } from './format'
import {
  ClinicalErrorBandChart,
  DimensionBars,
  ReportRadar,
  type ClinicalBandItem,
  type DimensionScore,
} from './ReportCharts'
import { SessionQualityBanner, type SessionQuality } from './SessionQualityBanner'
import { ParentReportView } from './ParentReportView'
import { ReportMethodology } from './ReportMethodology'
import {
  DIMENSION_PARENT_GUIDE,
  LEVEL_META,
  formatDurationFa,
  formatSignedScore,
} from '../data/reportContent'
import type { AssessmentReport, DimensionOverview } from '../types/report'

function asQuality(status: string): SessionQuality {
  if (status === 'CAUTION' || status === 'INSUFFICIENT') return status
  return 'INTERPRETABLE'
}

function sePrecisionLabel(se: number): { label: string; note: string } {
  if (se <= 0.35) {
    return {
      label: 'دقت بالا (SE ≤ ۰٫۳۵)',
      note: 'خطای مدل نسبتاً کوچک است؛ این شاخص به‌تنهایی کفایت پوشش یا اعتبار کالیبراسیون را اثبات نمی‌کند.',
    }
  }
  if (se <= 0.6) {
    return {
      label: 'دقت متوسط (۰٫۳۵ < SE ≤ ۰٫۶۰)',
      note: 'این یک بازه خطای میانی در قواعد محصول است، نه تضمین اعتبار برآورد؛ پوشش و کیفیت جلسه را جداگانه بررسی کنید.',
    }
  }
  return {
    label: 'عدم قطعیت بالا (SE > ۰٫۶۰)',
    note: 'بازهٔ اطمینان عریض است؛ در تفسیر بالینی از نتیجه‌گیری قطعی دربارهٔ برتری یا افت این بُعد خودداری شود.',
  }
}

function confidenceLabel(level: string): string {
  if (level === 'PRELIMINARY') return 'مقدماتی؛ نیازمند بررسی کالیبراسیون'
  if (level === 'HIGH') return 'اطمینان بالا (HIGH)'
  if (level === 'MODERATE') return 'اطمینان متوسط (MODERATE)'
  return 'اطمینان پایین (LOW)'
}

export function CounselorReportView({
  report,
  onApprove,
  approving,
  approveError,
  approveSuccess,
  readOnly = false,
}: {
  report: AssessmentReport
  onApprove: (notes: string) => Promise<void>
  approving: boolean
  approveError: string
  approveSuccess: boolean
  readOnly?: boolean
}) {
  const [viewMode, setViewMode] = useState<'counselor' | 'parent-preview'>('counselor')
  const [sectionTab, setSectionTab] = useState<'all' | 'clinical' | 'glassbox'>('all')
  const [notes, setNotes] = useState(report.clinician_notes ?? '')

  const isApproved =
    report.clinician_review_status === 'APPROVED' ||
    report.clinician_review_status === 'SIGNED_BY_CLINICIAN'

  const sortedDims = [...report.ability_overview].sort((a, b) => b.ability_score - a.ability_score)
  const leader = sortedDims[0]
  const lowest = sortedDims[sortedDims.length - 1]
  const spread = leader && lowest ? leader.ability_score - lowest.ability_score : 0
  const avgSecPerItem =
    report.total_answered_questions > 0
      ? report.total_duration_seconds / report.total_answered_questions
      : 0

  const radarDimensions: DimensionScore[] = report.ability_overview.map((d) => ({
    key: d.dimension_code,
    label: DIMENSION_PARENT_GUIDE[d.dimension_code]?.shortName ?? d.dimension_name,
    score: d.percentile_rank,
  }))

  const clinicalBands: ClinicalBandItem[] = sortedDims.map((d) => ({
    key: d.dimension_code,
    label: DIMENSION_PARENT_GUIDE[d.dimension_code]?.shortName ?? d.dimension_name,
    theta: d.ability_score,
    ciLow: d.confidence_interval_low,
    ciHigh: d.confidence_interval_high,
    se: d.uncertainty,
    evidence: d.evidence_count,
  }))

  const approvedDateLabel = report.reviewed_at
    ? new Date(report.reviewed_at).toLocaleString('fa-IR', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null

  return (
    <div className="space-y-8">
      {/* نوار کنترل مشاور: وضعیت تأیید + سوییچ پیش‌نمایش والد */}
      <GlassPanel className="space-y-5 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  isApproved
                    ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-amber-500/35 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                }`}
              >
                {isApproved ? (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    یادداشت مشاور ثبت شده است
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    کارنامه برای خانواده قابل مشاهده است
                  </>
                )}
              </span>
              {approvedDateLabel && (
                <span className="text-xs text-muted-foreground">
                  زمان تأیید: {approvedDateLabel}
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-gradient-atlas">
              پروندهٔ تخصصی و ارزیابی بالینی نشست
            </h2>
          </div>

          <div
            className="inline-flex rounded-full border border-border/80 bg-card/85 p-1 shadow-sm"
            role="tablist"
            aria-label="تغییر نمای گزارش"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'counselor'}
              onClick={() => setViewMode('counselor')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                viewMode === 'counselor'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Microscope className="h-3.5 w-3.5" />
              نمای تخصصی مشاور
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'parent-preview'}
              onClick={() => setViewMode('parent-preview')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                viewMode === 'parent-preview'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              مشاهدهٔ نمای والد
            </button>
          </div>
        </div>

        {/* پنل تأیید و انتشار واقعی به دیتابیس */}
        <div className="grid gap-4 rounded-2xl border border-border/75 bg-card/75 p-4 lg:grid-cols-12 lg:items-end">
          <label className="space-y-1.5 lg:col-span-8">
            <span className="block text-xs font-semibold text-foreground">
              یادداشت کوتاه مشاور برای نمایش در کارنامهٔ والد (اختیاری)
            </span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: در جلسهٔ پیگیری، روی تمرین‌های ترتیبی بدون محدودیت زمانی تمرکز شود."
              className="w-full rounded-xl border border-input bg-background/80 px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
            />
          </label>
          <div className="flex flex-col gap-2 lg:col-span-4">
            <button
              type="button"
              disabled={approving || readOnly}
              onClick={() => void onApprove(notes)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[var(--atlas-blue)] to-[var(--atlas-purple)] px-4 py-2.5 text-sm font-semibold text-white shadow-md transition hover:opacity-95 disabled:opacity-60"
            >
              <UserCheck className="h-4 w-4" />
              {readOnly ? 'ثبت یادداشت در پیش‌نمایش غیرفعال است' : approving
                ? 'در حال ثبت یادداشت…'
                : isApproved
                  ? 'به‌روزرسانی یادداشت مشاور'
                  : 'ثبت یادداشت برای خانواده'}
            </button>
            {approveSuccess && (
              <p role="status" className="text-center text-xs font-medium text-emerald-700 dark:text-emerald-300">
                یادداشت مشاور در کارنامه خانواده ثبت شد.
              </p>
            )}
            {approveError && (
              <p role="alert" className="text-center text-xs font-medium text-destructive">
                {approveError}
              </p>
            )}
          </div>
        </div>

        {viewMode === 'counselor' && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-4">
            <span className="text-xs text-muted-foreground">فیلتر بخش‌های پرونده:</span>
            {(
              [
                { id: 'all', label: 'هر دو بخش (کامل)' },
                { id: 'clinical', label: 'بخش اول: تحلیل فنی نتیجه' },
                { id: 'glassbox', label: 'بخش دوم: اتاق شیشه‌ای (منطق استنتاج)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSectionTab(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  sectionTab === tab.id
                    ? 'bg-secondary text-secondary-foreground ring-1 ring-primary/30'
                    : 'bg-card/70 text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </GlassPanel>

      {viewMode === 'parent-preview' ? (
        <ParentReportView report={report} previewBanner />
      ) : (
        <>
          {/* ==========================================================
              بخش اول: تحلیل فنی و تخصصی نتیجه برای مشاور
             ========================================================== */}
          {(sectionTab === 'all' || sectionTab === 'clinical') && (
            <section className="space-y-6" aria-label="تحلیل فنی و تخصصی نتیجه">
              <GlassPanel className="space-y-4 p-6 sm:p-8">
                <h3 className="text-xl font-bold">صورت‌بندی تخصصی نشست برای مشاور</h3>
                <p className="leading-8">در این نشست {fa(report.total_answered_questions)} پاسخ در {formatDurationFa(report.total_duration_seconds)} ثبت شده است. کیفیت جلسه: {report.quality_status === 'INTERPRETABLE' ? 'قابل تفسیر با بررسی جداگانه هر بُعد' : 'محدود؛ از نتیجه‌گیری قطعی و مقایسه رتبه‌ای خودداری شود'}. میانگین خطای استاندارد {fa(report.confidence_audit.average_uncertainty, 2)} است و جایگزین بررسی خطای تک‌تک ابعاد نیست.</p>
                <p className="leading-8">{report.technical_audit?.ranking_explanation ?? 'برای گزارش قدیمی، مبنای نتیجه‌گیری و کیفیت داده‌ها را پیش از هر مقایسه با دقت بازبینی کنید.'} اختلاف بیشترین و کمترین برآورد {fa(spread, 2)} واحد است؛ این اختلاف به‌تنهایی شواهد تفاوت معنادار یا پایداری نیست.</p>
                {sortedDims.map((item) => <p className="leading-8" key={item.dimension_code}><strong>{item.dimension_name}: </strong>برآورد θ برابر {fa(item.ability_score, 2)}، خطای استاندارد {fa(item.uncertainty, 2)}، بازه مدل از {fa(item.confidence_interval_low, 2)} تا {fa(item.confidence_interval_high, 2)} و {fa(item.evidence_count)} شاهد ثبت شده است. {report.quality_status !== 'INTERPRETABLE' || item.evidence_count < 3 || item.uncertainty > 0.75 ? 'این بُعد در این نشست مبنای کافی برای برداشت اختصاصی ندارد؛ پوشش و شرایط اجرا را بررسی کنید.' : 'این برآورد باید در کنار بازه عدم‌قطعیت و شواهد سایر ابعاد بررسی شود؛ از انتساب مستقیم راهبرد ذهنی یا ویژگی پایدار پرهیز کنید.'}</p>)}
                <p className="leading-8 text-muted-foreground">برای گفت‌وگو با خانواده، شرایط اجرا، آشنایی قبلی، زبان، انگیزه و فرصت تجربه را جویا شوید؛ این موارد مستقیماً در داده‌های این گزارش اندازه‌گیری نشده‌اند. این گزارش تشخیص بالینی، هنجار سنی یا ابزار تعیین مسیر شغلی نیست.</p>
              </GlassPanel>
              <GlassPanel className="p-6 sm:p-8"><ReportMethodology /></GlassPanel>
              <GlassPanel className="space-y-3 p-6 sm:p-8">
                <h3 className="text-xl font-bold">شناسه و محدودیت ممیزی نشست</h3>
                <dl className="grid gap-3 leading-7 sm:grid-cols-2">
                  <div><dt className="font-bold">نسخه بانک سؤال</dt><dd>{report.question_bank_version || 'در این گزارش ثبت نشده است'}</dd></div>
                  <div><dt className="font-bold">علت توقف</dt><dd>{report.completion_reason || 'در این گزارش ثبت نشده است'}</dd></div>
                  <div><dt className="font-bold">سن هنگام آزمون</dt><dd>{report.student_age_at_assessment != null ? `${fa(report.student_age_at_assessment)} سال` : 'در این گزارش ثبت نشده است'}</dd></div>
                  <div><dt className="font-bold">نسخه موتور و گزارش</dt><dd dir="ltr" className="text-right">{report.algorithm_version} / {report.report_version}</dd></div>
                </dl>
                <p className="leading-7">داده‌های ثبت‌نشده را نمی‌توان از روی نمره بازسازی کرد. پارامترهای هر گویه و مسیر پاسخ برای بازتولید مستقل لازم‌اند؛ نبود نمایش آنها در این صفحه به معنی ممیزی کامل نیست.</p>
                <p className="leading-7">این نتایج به‌تنهایی تشخیص بالینی، سنجش شخصیت، تعیین علت دشواری یا پیش‌بینی موفقیت شغلی نیستند. شواهد، شرایط اجرا و نظر خانواده را پیش از تأیید بررسی کنید.</p>
              </GlassPanel>
              <GlassPanel className="space-y-6 p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
                  <div className="flex items-center gap-2.5">
                    <Activity className="h-5 w-5 text-primary" />
                    <div>
                      <h3 className="text-lg font-bold text-foreground">
                        بخش اول: تحلیل فنی و روان‌سنجی نتیجه
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        داده‌های کمی، خطای استاندارد، بازه‌های اطمینان و ممیزی کیفیت نشست برای تفسیر تخصصی مشاور
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs text-muted-foreground" dir="ltr">
                    <span className="rounded-lg border border-border/70 bg-card/80 px-2.5 py-1">
                      algo: {report.algorithm_version}
                    </span>
                    <span className="rounded-lg border border-border/70 bg-card/80 px-2.5 py-1">
                      report: {report.report_version}
                    </span>
                  </div>
                </div>

                {/* شاخص‌های تله‌متری نشست */}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-2xl border border-border/70 bg-card/75 p-4">
                    <div className="text-xs text-muted-foreground">حجم پاسخ و زمان کل</div>
                    <div className="mt-1 text-base font-bold text-foreground tabular-nums">
                      {fa(report.total_answered_questions)} گویه · {formatDurationFa(report.total_duration_seconds)}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground tabular-nums">
                      میانگین هر گویه: {fa(avgSecPerItem, 1)} ثانیه
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border/70 bg-card/75 p-4">
                    <div className="text-xs text-muted-foreground">اطمینان کلی مدل</div>
                    <div className="mt-1 text-base font-bold text-foreground">
                      {confidenceLabel(report.confidence_audit.overall_confidence)}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground tabular-nums">
                      میانگین خطای استاندارد (SE): {fa(report.confidence_audit.average_uncertainty, 3)}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border/70 bg-card/75 p-4">
                    <div className="text-xs text-muted-foreground">دامنهٔ تفکیک پروفایل (Δθ)</div>
                    <div className="mt-1 text-base font-bold text-foreground tabular-nums">
                      {fa(spread, 2)} واحد لاجیت
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      اختلاف خام؛ بدون لحاظ عدم‌قطعیت
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border/70 bg-card/75 p-4">
                    <div className="text-xs text-muted-foreground">شناسهٔ نشست و مدرسه</div>
                    <div className="mt-1 truncate text-xs font-semibold text-foreground" dir="ltr">
                      {report.assessment_session_id}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {report.school_name || 'مدرسه ثبت نشده'}
                    </div>
                  </div>
                </div>

                <SessionQualityBanner quality={asQuality(report.quality_status)} />

                {/* دلایل کیفیت و پرچم‌های ناهنجاری */}
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2 rounded-2xl border border-border/70 bg-card/75 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                      <ClipboardCheck className="h-4 w-4 text-primary" />
                      گزارش ممیزی کیفیت نشست
                    </div>
                    <ul className="space-y-1.5 text-xs leading-6 text-muted-foreground">
                      {report.quality_reasons.map((r, i) => (
                        <li key={i}>• {r}</li>
                      ))}
                      <li>• {report.confidence_audit.coverage_summary}</li>
                    </ul>
                  </div>

                  <div className="space-y-2 rounded-2xl border border-border/70 bg-card/75 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                      پرچم‌های رفتاری و محدودیت‌های اندازه
                    </div>
                    {report.anomaly_flags.length > 0 ? (
                      <ul className="space-y-1.5 text-xs leading-6 text-amber-800 dark:text-amber-300">
                        {report.anomaly_flags.map((flag, i) => (
                          <li key={i}>• {flag}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs leading-6 text-muted-foreground">
                        پرچمی در داده‌های گزارش ثبت نشده است؛ این به‌تنهایی سلامت کامل اجرا را اثبات نمی‌کند.
                      </p>
                    )}
                    <p className="border-t border-border/50 pt-2 text-xs leading-6 text-muted-foreground">
                      {report.confidence_audit.limitations_notice}
                    </p>
                  </div>
                </div>

                {/* نمودارهای تحلیلی مشاور */}
                <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
                  <div className="rounded-3xl border border-border/70 bg-card/70 p-4 lg:col-span-5">
                    <ReportRadar dimensions={radarDimensions} />
                  </div>
                  <div className="space-y-4 rounded-3xl border border-border/70 bg-card/70 p-4 lg:col-span-7">
                    <ClinicalErrorBandChart dimensions={clinicalBands} />
                    <div className="border-t border-border/60 pt-4">
                      <DimensionBars dimensions={radarDimensions} />
                    </div>
                  </div>
                </div>

                <div className="space-y-3 rounded-3xl border border-border/70 bg-card/70 p-4">
                  <h4 className="font-bold">پوشش شواهد ثبت‌شده در هر بُعد</h4>
                  <p className="text-sm leading-7 text-muted-foreground">طول میله‌ها نسبت به بیشترین تعداد شاهد همین جلسه است؛ گویه‌ها ممکن است در چند بُعد سهم داشته باشند و جمع آن‌ها الزاماً برابر تعداد پاسخ‌ها نیست.</p>
                  {report.ability_overview.map((item) => <div key={item.dimension_code} className="space-y-1"><div className="flex justify-between gap-3 text-sm"><span>{item.dimension_name}</span><span>{fa(item.evidence_count)} شاهد</span></div><div className="h-3 rounded-full bg-muted"><div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.max(0, item.evidence_count) / Math.max(1, ...report.ability_overview.map((entry) => entry.evidence_count)) * 100}%` }} /></div></div>)}
                </div>

                {/* جدول دقیق روان‌سنجی ابعاد */}
                <div className="overflow-x-auto rounded-2xl border border-border/80 bg-card/80">
                  <table className="w-full min-w-[640px] text-right text-xs">
                    <thead className="border-b border-border/70 bg-muted/50 text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 font-semibold">بُعد شناختی</th>
                        <th className="px-3 py-3 font-semibold">توانایی (θ)</th>
                        <th className="px-3 py-3 font-semibold">خطای استاندارد (SE)</th>
                        <th className="px-3 py-3 font-semibold">بازه اطمینان ۹۵٪</th>
                        <th className="px-3 py-3 font-semibold">صدک مدل</th>
                        <th className="px-3 py-3 font-semibold">تعداد شواهد</th>
                        <th className="px-4 py-3 font-semibold">سطح تفسیری</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {sortedDims.map((dim: DimensionOverview) => {
                        const lvl = LEVEL_META[dim.interpretation_level] ?? LEVEL_META.COMPETENT
                        return (
                          <tr key={dim.dimension_code} className="hover:bg-muted/25">
                            <td className="px-4 py-3 font-semibold text-foreground">
                              {dim.dimension_name}
                            </td>
                            <td className="px-3 py-3 font-mono font-semibold tabular-nums text-foreground" dir="ltr">
                              {formatSignedScore(dim.ability_score)}
                            </td>
                            <td className="px-3 py-3 font-mono tabular-nums text-muted-foreground" dir="ltr">
                              {fa(dim.uncertainty, 3)}
                            </td>
                            <td className="px-3 py-3 font-mono tabular-nums text-muted-foreground" dir="ltr">
                              [{formatSignedScore(dim.confidence_interval_low)},{' '}
                              {formatSignedScore(dim.confidence_interval_high)}]
                            </td>
                            <td className="px-3 py-3 tabular-nums text-foreground">
                              {fa(dim.percentile_rank)}
                            </td>
                            <td className="px-3 py-3 tabular-nums text-foreground">
                              {fa(dim.evidence_count)} گویه
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${lvl.badgeTone}`}>
                                {lvl.clinicalLabel}
                              </span>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* یادداشت‌های تفسیری هر بُعد برای مشاور */}
                <div className="space-y-3">
                  <h4 className="text-sm font-bold text-foreground">
                    تفسیر بالینی بُعد به بُعد و ملاحظات جلسهٔ بازخورد با خانواده
                  </h4>
                  <div className="grid gap-4 md:grid-cols-2">
                    {sortedDims.map((dim) => {
                      const seInfo = sePrecisionLabel(dim.uncertainty)
                      const lowEvidence = dim.evidence_count < 3
                      return (
                        <div
                          key={dim.dimension_code}
                          className="space-y-2.5 rounded-2xl border border-border/75 bg-card/80 p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-foreground">
                              {dim.dimension_name}
                            </span>
                            <span className="text-xs font-medium text-primary">{seInfo.label}</span>
                          </div>
                          <p className="text-xs leading-6 text-muted-foreground">{seInfo.note}</p>
                          {lowEvidence && (
                            <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                              هشدار شواهد اندک: تنها {fa(dim.evidence_count)} گویه در این بُعد ثبت شده؛ این نتیجه باید در گفت‌وگو با والد به‌عنوان مشاهدهٔ اولیه مطرح شود.
                            </p>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* جمع‌بندی کاربردی برای جلسه مشاوره */}
                <div className="rounded-2xl border border-primary/25 bg-primary/5 p-5 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                    <Layers className="h-4 w-4 text-primary" />
                    چهارچوب پیشنهادی برای گفت‌وگوی مشاور با والدین
                  </div>
                  <p className="text-sm leading-7 text-foreground/90">{report.general_summary}</p>
                  {report.recommendations.length > 0 && (
                    <ul className="space-y-1.5 pt-2 text-xs leading-6 text-muted-foreground">
                      {report.recommendations.map((rec, i) => (
                        <li key={i}>• {rec}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </GlassPanel>
            </section>
          )}

          {/* ==========================================================
              بخش دوم: اتاق شیشه‌ای (Glass-Box Audit)
             ========================================================== */}
          {(sectionTab === 'all' || sectionTab === 'glassbox') && (
            <section className="space-y-6" aria-label="اتاق شیشه‌ای استنتاج">
              <GlassPanel className="space-y-6 p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
                  <div className="flex items-center gap-2.5">
                    <FileSearch className="h-5 w-5 text-primary" />
                    <div>
                      <h3 className="text-lg font-bold text-foreground">
                        بخش دوم: اتاق شیشه‌ای (مسیر تبدیل پاسخ‌ها به نتیجه)
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        شفافیت کامل الگوریتم، مراحل محاسبهٔ نمرهٔ توانایی، منطق صدور ادعای برتری نسبی و محدودیت‌های مدل
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-border/70 bg-card/80 px-3 py-1 text-xs font-medium text-muted-foreground">
                    {report.report_mode}
                  </span>
                </div>

                {report.technical_audit ? (
                  <>
                    {/* خلاصه متدولوژی */}
                    <div className="rounded-2xl border border-border/75 bg-card/80 p-5 space-y-2">
                      <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                        <FlaskConical className="h-4 w-4 text-primary" />
                        مبنای محاسباتی این کارنامه
                      </div>
                      <p className="text-sm leading-7 text-foreground/90">
                        {report.technical_audit.method_summary}
                      </p>
                    </div>

                    {/* وضعیت صدور ادعای برتری نسبی */}
                    <div
                      className={`rounded-2xl border p-5 space-y-2 ${
                        report.technical_audit.claim_allowed
                          ? 'border-emerald-500/35 bg-emerald-500/10'
                          : 'border-amber-500/35 bg-amber-500/10'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                        {report.technical_audit.claim_allowed ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
                        ) : (
                          <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-300" />
                        )}
                        {report.technical_audit.claim_title}
                      </div>
                      <p className="text-sm leading-7 text-foreground/90">
                        {report.technical_audit.ranking_explanation}
                      </p>
                    </div>

                    {/* مراحل پردازش نشست */}
                    <div className="space-y-3">
                      <h4 className="text-sm font-bold text-foreground">
                        زنجیرهٔ پردازش داده‌ها از لحظهٔ ثبت پاسخ تا ساخت کارنامه
                      </h4>
                      <ol className="space-y-3">
                        {report.technical_audit.session_steps.map((step, index) => (
                          <li
                            key={index}
                            className="flex items-start gap-3.5 rounded-2xl border border-border/70 bg-card/75 p-4"
                          >
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                              {fa(index + 1)}
                            </span>
                            <div className="space-y-1">
                              <div className="text-sm font-bold text-foreground">{step.step}</div>
                              <p className="text-xs leading-6 text-muted-foreground">{step.detail}</p>
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>

                    {/* ردیابی بُعد به بُعد */}
                    <div className="space-y-4">
                      <h4 className="text-sm font-bold text-foreground">
                        ردیابی دقیق محاسبه برای تک‌تک ابعاد
                      </h4>
                      <div className="space-y-4">
                        {report.technical_audit.dimensions.map((td) => (
                          <div
                            key={td.dimension_code}
                            className="space-y-3 rounded-3xl border border-border/80 bg-card/80 p-5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
                              <div>
                                <h5 className="text-base font-bold text-foreground">
                                  {td.dimension_name}
                                </h5>
                                <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground" dir="ltr">
                                  <span>θ = {formatSignedScore(td.ability_score)}</span>
                                  <span>SE = {fa(td.uncertainty, 3)}</span>
                                  <span>
                                    CI95 = [{formatSignedScore(td.confidence_interval_low)},{' '}
                                    {formatSignedScore(td.confidence_interval_high)}]
                                  </span>
                                  <span>n = {fa(td.evidence_count)}</span>
                                </div>
                              </div>
                              <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary tabular-nums">
                                صدک مدل: {fa(td.percentile_rank)}
                              </span>
                            </div>

                            <div className="grid gap-3 md:grid-cols-2">
                              {td.steps.map((s, idx) => (
                                <div
                                  key={idx}
                                  className="rounded-2xl border border-border/60 bg-background/50 p-3.5"
                                >
                                  <div className="text-xs font-bold text-primary">{s.step}</div>
                                  <p className="mt-1 text-xs leading-6 text-foreground/90">
                                    {s.detail}
                                  </p>
                                </div>
                              ))}
                            </div>

                            <div className="rounded-2xl border border-primary/25 bg-primary/5 p-3.5 text-xs leading-6 text-foreground">
                              <strong>حکم نهایی مدل برای این بُعد: </strong>
                              {td.verdict}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* محدودیت‌ها و مرزهای تفسیری */}
                    {report.technical_audit.caveats.length > 0 && (
                      <div className="rounded-2xl border border-border/75 bg-muted/40 p-5 space-y-2">
                        <div className="text-xs font-bold text-foreground">
                          مرزهای علمی و نکات احتیاطی برای استناد مشاور
                        </div>
                        <ul className="space-y-1.5 text-xs leading-6 text-muted-foreground">
                          {report.technical_audit.caveats.map((c, idx) => (
                            <li key={idx}>• {c}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    دادهٔ ممیزی فنی برای این کارنامه ثبت نشده است.
                  </p>
                )}
              </GlassPanel>
            </section>
          )}
        </>
      )}
    </div>
  )
}
