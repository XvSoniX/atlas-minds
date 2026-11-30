import { Link } from 'react-router'
import {
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Layers,
  ArrowLeft,
  FileText,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import type { AssessmentReport } from '../types/assessment.types'
import { familyPortrait, resolveReportReading, signed } from '../lib/report-reading'
import { AssessmentReportCharts, FamilyAbilityBars } from './assessment-report-charts'
import { AssessmentTechnicalPanel } from './assessment-technical-panel'

export interface AssessmentReportViewProps {
  report: AssessmentReport
  onRestart: () => void
}

const QUALITY_META: Record<
  string,
  { label: string; badgeStyle: string; icon: typeof CheckCircle2 }
> = {
  INTERPRETABLE: {
    label: 'قابل تفسیر و معتبر (داده‌های نشست سالم)',
    badgeStyle: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    icon: CheckCircle2,
  },
  CAUTION: {
    label: 'قابل تفسیر با احتیاط (شواهد نیازمند بررسی تکمیلی مشاور)',
    badgeStyle: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    icon: AlertTriangle,
  },
  INSUFFICIENT: {
    label: 'شواهد ناکافی برای استنتاج قطعی',
    badgeStyle: 'bg-destructive/10 text-destructive border-destructive/20',
    icon: AlertTriangle,
  },
}

const DIMENSION_LABELS: Record<string, { title: string; color: string }> = {
  logical_reasoning: { title: 'استدلال منطقی', color: 'bg-chart-1' },
  algorithmic_thinking: { title: 'تفکر الگوریتمی', color: 'bg-brand' },
  problem_solving: { title: 'حل مسئله و خطایابی', color: 'bg-chart-3' },
  spatial_reasoning: { title: 'ادراک فضایی و الگو', color: 'bg-chart-4' },
  computational_thinking: { title: 'درک محاسباتی', color: 'bg-chart-2' },
}

const LEVEL_STYLES: Record<string, string> = {
  EXEMPLARY: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  ADVANCED: 'bg-brand-subtle text-brand',
  COMPETENT: 'bg-muted text-foreground',
  DEVELOPING: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  BEGINNER: 'bg-destructive/10 text-destructive',
}

export function AssessmentReportView({ report, onRestart }: AssessmentReportViewProps) {
  const quality = QUALITY_META[report.quality_status] ?? QUALITY_META.INTERPRETABLE
  const QualityIcon = quality.icon
  const reading = resolveReportReading(report)
  const portrait = familyPortrait(report, reading)

  // Overall Theta conversion from ability_overview average or default
  const avgTheta =
    report.ability_overview.length > 0
      ? report.ability_overview.reduce((sum, dim) => sum + dim.ability_score, 0) /
        report.ability_overview.length
      : 0
  const thetaPercent = Math.min(100, Math.max(10, Math.round(((avgTheta + 3) / 6) * 100)))

  return (
    <div className="w-full max-w-[56rem] space-y-6">
      {/* 1. Official Header Card */}
      <Card className="overflow-hidden rounded-3xl border-border-subtle bg-card shadow-sm">
        <div className="bg-linear-to-l from-brand-50 via-white to-brand-100/40 p-6 md:p-8 dark:from-brand-950/40 dark:via-card dark:to-card">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-subtle px-3 py-1 text-xs font-semibold text-brand">
                  <Sparkles className="size-3.5" />
                  <span>کارنامه تحلیلی رسمی پلتفرم AtlasMinds</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${quality.badgeStyle}`}
                >
                  <QualityIcon className="size-3.5" />
                  <span>{quality.label}</span>
                </span>
              </div>
              <h2 className="text-xl font-bold tracking-tight text-foreground md:text-2xl">
                نتایج ارزیابی هوش محاسباتی و تفکر الگوریتمی
              </h2>
              <p className="text-xs text-muted-foreground">
                شناسه جلسه: {report.assessment_session_id.slice(0, 12)}... • مدت زمان:{' '}
                {Math.round(report.total_duration_seconds)} ثانیه • تعداد سؤالات پاسخ‌داده‌شده:{' '}
                {report.total_answered_questions}
              </p>
            </div>

            {/* Score Donut Badge */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-card p-4 shadow-xs">
              <div className="relative flex size-24 items-center justify-center">
                <svg className="size-full -rotate-90" viewBox="0 0 100 100">
                  <circle
                    className="text-border-subtle"
                    strokeWidth="8"
                    stroke="currentColor"
                    fill="transparent"
                    r="40"
                    cx="50"
                    cy="50"
                  />
                  <circle
                    className="text-brand transition-all duration-1000"
                    strokeWidth="8"
                    strokeDasharray={251.2}
                    strokeDashoffset={251.2 * (1 - thetaPercent / 100)}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="transparent"
                    r="40"
                    cx="50"
                    cy="50"
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center text-center">
                  <span className="text-base font-bold text-foreground">
                    {avgTheta >= 0 ? `+${avgTheta.toFixed(2)}` : avgTheta.toFixed(2)}
                  </span>
                  <span className="text-[10px] text-muted-foreground">میانگین توانایی</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <CardContent className="space-y-6 p-6 md:p-8">
          {/* Executive Clinical Narrative */}
          <section className="space-y-4" aria-labelledby="family-report-title">
            <h3 id="family-report-title" className="flex items-center gap-2 text-base font-bold text-foreground">
              <FileText className="size-4 text-brand" />
              <span>برای خانواده</span>
            </h3>
            <p className="text-sm leading-relaxed text-foreground">{portrait.story}</p>
            <FamilyAbilityBars dimensions={report.ability_overview} />
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {reading.narratives.map((item) => (
                <li key={item.dimension_code} className="rounded-2xl border border-border-subtle bg-card p-3">
                  <p className="text-xs font-bold text-foreground">{item.dimension_name}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.lens}</p>
                </li>
              ))}
            </ul>
            <article className="space-y-2 rounded-2xl border border-brand/30 bg-brand-subtle/40 p-4">
              <h4 className="text-sm font-bold text-foreground">
                {portrait.usualLead} چه کارهایی انجام می‌دهند؟
              </h4>
              <p className="text-xs text-muted-foreground">الگوی این نشست: {portrait.focusName}</p>
              <ul className="list-inside list-disc space-y-1 text-sm leading-relaxed text-foreground">
                {portrait.usualPaths.map((path) => (
                  <li key={path}>{path}</li>
                ))}
              </ul>
              <p className="text-xs leading-relaxed text-muted-foreground">{portrait.usualNote}</p>
            </article>
            {report.recommendations.length > 0 && (
              <section className="space-y-2 rounded-2xl border border-border-subtle bg-card p-4">
                <h4 className="text-sm font-bold text-foreground">در خانه چه کار کنیم؟</h4>
                <ul className="list-inside list-disc space-y-1 text-sm leading-relaxed text-foreground">
                  {report.recommendations.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            )}
          </section>

          <section className="space-y-4 border-t border-border-subtle pt-6" aria-labelledby="technical-report-title">
            <h3 id="technical-report-title" className="text-base font-bold text-foreground">جزئیات فنی</h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              این بخش همان محاسبه را نشان می‌دهد: چرا جملهٔ استعداد گفته شد یا گفته نشد.
            </p>
            <AssessmentTechnicalPanel audit={reading.audit} />
            <AssessmentReportCharts dimensions={report.ability_overview} />
            {report.quality_reasons.length > 0 && (
              <ul className="list-inside list-disc space-y-1 text-xs leading-relaxed text-muted-foreground">
                {report.quality_reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            )}
            <p className="text-xs leading-relaxed text-muted-foreground">{report.general_summary}</p>

          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
              <Layers className="size-4 text-brand" />
              <span>نمایه شایستگی ۵ بعدی شناختی</span>
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {report.ability_overview.map((dim) => {
                const meta = DIMENSION_LABELS[dim.dimension_code] ?? {
                  title: dim.dimension_name,
                  color: 'bg-brand',
                }
                const dimTheta = dim.ability_score
                const dimPercent = Math.min(
                  100,
                  Math.max(10, Math.round(((dimTheta + 3) / 6) * 100)),
                )

                return (
                  <div
                    key={dim.dimension_code}
                    className="space-y-2 rounded-2xl border border-border-subtle bg-card p-4 shadow-2xs"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                      <span>{meta.title}</span>
                      <span className="text-brand font-mono">
                        {dimTheta >= 0 ? `+${dimTheta.toFixed(2)}` : dimTheta.toFixed(2)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-border-subtle">
                      <div
                        className={`h-full rounded-full ${meta.color} transition-all duration-700`}
                        style={{ width: `${dimPercent}%` }}
                      />
                    </div>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      بازه {signed(dim.confidence_interval_low)} تا {signed(dim.confidence_interval_high)} · خطا{' '}
                      {dim.uncertainty} · رتبهٔ مدل {dim.percentile_rank} · {dim.evidence_count} گویه
                    </p>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-bold text-foreground">خوانش هر بُعد</h3>
            <div className="space-y-3">
              {reading.narratives.map((item) => (
                <article key={item.dimension_code} className="rounded-2xl border border-border-subtle bg-card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-foreground">{item.dimension_name}</h4>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${LEVEL_STYLES[item.interpretation_level] ?? LEVEL_STYLES.COMPETENT}`}
                    >
                      {item.level_label}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{item.family_reading}</p>
                  <p className="mt-2 text-xs font-medium text-foreground">{item.relative_note}</p>
                </article>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <ScoreList
              title="برآوردهای مثبت"
              items={report.strengths.map((item) => ({
                key: item.dimension_code,
                title: item.title,
                body: item.description,
              }))}
            />
            <ScoreList
              title="اولویت تمرین"
              items={report.growth_areas.map((item) => ({
                key: item.dimension_code,
                title: item.title,
                body: item.description,
              }))}
            />
          </div>

          <section className="rounded-2xl border border-border-subtle bg-card p-4">
            <h3 className="text-sm font-bold text-foreground">اطمینان اندازه‌گیری</h3>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              سطح {report.confidence_audit.overall_confidence} · میانگین خطا{' '}
              {report.confidence_audit.average_uncertainty}. {report.confidence_audit.coverage_summary}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {report.confidence_audit.limitations_notice}
            </p>
          </section>

          {report.next_experiments.length > 0 && (
            <section className="space-y-2 rounded-2xl border border-border-subtle bg-card p-4">
              <h3 className="text-sm font-bold text-foreground">آزمایش بعدی</h3>
              <ul className="list-inside list-disc space-y-1 text-xs leading-relaxed text-muted-foreground">
                {report.next_experiments.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          )}

          {/* Observed Highlights & Strengths */}
          {report.observed_highlights.length > 0 && (
            <section className="space-y-2.5 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                <span>شواهد عینی و نقاط قوت مشاهده‌شده در آزمون</span>
              </h3>
              <ul className="list-inside list-disc space-y-1 text-xs leading-relaxed text-muted-foreground">
                {report.observed_highlights.map((highlight, idx) => (
                  <li key={idx}>{highlight}</li>
                ))}
              </ul>
            </section>
          )}

          {/* Anomaly / Quality Flags */}
          {report.anomaly_flags.length > 0 && (
            <section className="space-y-2 rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-xs">
              <h3 className="flex items-center gap-2 font-bold text-destructive">
                <AlertTriangle className="size-4" />
                <span>نشانگرهای کیفیت نشست</span>
              </h3>
              <ul className="list-inside list-disc space-y-0.5 text-muted-foreground">
                {report.anomaly_flags.map((flag, idx) => (
                  <li key={idx}>{flag}</li>
                ))}
              </ul>
            </section>
          )}
          </section>
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-surface-subtle/40 px-6 py-4">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="rounded-xl border-border-subtle text-xs"
          >
            <Link to="/" className="flex items-center gap-1.5">
              <ArrowLeft className="size-3.5" />
              <span>بازگشت به داشبورد</span>
            </Link>
          </Button>

          <Button
            type="button"
            onClick={onRestart}
            className="rounded-xl text-xs shadow-sm shadow-brand/20"
          >
            <RotateCcw className="size-3.5" />
            <span>شروع آزمون جدید</span>
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}

function ScoreList({
  title,
  items,
}: {
  title: string
  items: { key: string; title: string; body: string }[]
}) {
  if (items.length === 0) return null
  return (
    <section className="space-y-2 rounded-2xl border border-border-subtle bg-card p-4">
      <h3 className="text-sm font-bold text-foreground">{title}</h3>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.key}>
            <p className="text-xs font-semibold text-foreground">{item.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.body}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
