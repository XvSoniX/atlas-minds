import {
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Compass,
  Lightbulb,
  MessageSquareHeart,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { GlassPanel } from '@/components/atlas/GlassPanel'
import { fa } from './format'
import {
  ParentPercentileBars,
  RadialScoreRing,
  ReportRadar,
  type DimensionScore,
  type ParentBarDimension,
} from './ReportCharts'
import { SessionQualityBanner, type SessionQuality } from './SessionQualityBanner'
import {
  DIMENSION_PARENT_GUIDE,
  LEVEL_META,
  formatDurationFa,
  resolveCognitiveArchetype,
} from '../data/reportContent'
import type { AssessmentReport, DimensionNarrative, DimensionOverview } from '../types/report'

function asQuality(status: string): SessionQuality {
  if (status === 'CAUTION' || status === 'INSUFFICIENT') return status
  return 'INTERPRETABLE'
}

export function ParentReportView({
  report,
  previewBanner = false,
}: {
  report: AssessmentReport
  previewBanner?: boolean
}) {
  const sortedDims = [...report.ability_overview].sort(
    (a, b) => b.percentile_rank - a.percentile_rank,
  )
  const topDim = sortedDims[0]
  const avgPercentile = sortedDims.length
    ? Math.round(sortedDims.reduce((acc, d) => acc + d.percentile_rank, 0) / sortedDims.length)
    : 50

  const archetype = resolveCognitiveArchetype(report)
  const narrativeByCode = new Map<string, DimensionNarrative>(
    report.dimension_narratives.map((n) => [n.dimension_code, n]),
  )

  const radarDimensions: DimensionScore[] = report.ability_overview.map((d) => ({
    key: d.dimension_code,
    label: DIMENSION_PARENT_GUIDE[d.dimension_code]?.shortName ?? d.dimension_name,
    score: d.percentile_rank,
  }))

  const barDimensions: ParentBarDimension[] = sortedDims.map((d) => {
    const meta = LEVEL_META[d.interpretation_level] ?? LEVEL_META.COMPETENT
    const narrative = narrativeByCode.get(d.dimension_code)
    return {
      key: d.dimension_code,
      label: d.dimension_name,
      percentile: d.percentile_rank,
      levelLabel: narrative?.level_label ?? meta.parentLabel,
      evidenceCount: d.evidence_count,
    }
  })

  const completedLabel = report.completed_at
    ? new Date(report.completed_at).toLocaleDateString('fa-IR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'ثبت‌شده'

  return (
    <div className="space-y-8">
      {previewBanner && (
        <div
          role="status"
          className="rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-foreground"
        >
          شما در حال مشاهدهٔ <strong>نمای دقیق والد</strong> هستید. این همان صفحه‌ای است که خانواده پس از تأیید مشاور مشاهده می‌کند.
        </div>
      )}

      {/* ۱. خلاصه وضعیت و کارت‌های کلیدی */}
      <GlassPanel className="space-y-6 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              تأییدشده توسط مشاور متخصص
            </div>
            <h2 className="text-2xl font-bold text-gradient-atlas">کارنامهٔ جامع توانمندی‌های شناختی</h2>
            <p className="text-sm text-muted-foreground">
              {report.school_name ? `${report.school_name} · ` : ''}تاریخ تکمیل: {completedLabel} · مدت نشست: {formatDurationFa(report.total_duration_seconds)}
            </p>
          </div>

          <div className="rounded-2xl border border-border/70 bg-card/80 px-4 py-2.5 text-xs text-muted-foreground">
            <div>تعداد کل پرسش‌های پاسخ‌داده‌شده</div>
            <div className="mt-0.5 text-lg font-bold text-foreground tabular-nums">
              {fa(report.total_answered_questions)} سؤال
            </div>
          </div>
        </div>

        <SessionQualityBanner quality={asQuality(report.quality_status)} />

        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex items-center gap-4 rounded-2xl border border-border/70 bg-card/80 p-4">
            <RadialScoreRing value={avgPercentile} label="میانگین جایگاه نسبی" />
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground">میانگین شاخص ابعاد</div>
              <div className="text-base font-bold text-foreground">صدک {fa(avgPercentile)} مدل</div>
              <p className="text-xs leading-5 text-muted-foreground">
                برآیند عملکرد در {fa(report.ability_overview.length)} بُعد شناختی این آزمون
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-border/70 bg-card/80 p-4">
            <RadialScoreRing value={topDim?.percentile_rank ?? 50} label="بُعد پیشتاز" />
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground">شاخص‌ترین بُعد در این نشست</div>
              <div className="text-base font-bold text-foreground">
                {topDim?.dimension_name ?? 'در حال ارزیابی'}
              </div>
              <p className="text-xs leading-5 text-muted-foreground">
                {topDim ? (LEVEL_META[topDim.interpretation_level]?.parentLabel ?? '') : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-center gap-1.5 rounded-2xl border border-border/70 bg-card/80 p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Compass className="h-4 w-4 text-primary" />
              تیپ فکری غالب
            </div>
            <div className="text-base font-bold text-foreground">{archetype.title}</div>
            <p className="text-xs leading-5 text-muted-foreground">
              الگوی هم‌مسیر: <strong className="text-foreground">{archetype.famousFigure.name}</strong>
            </p>
          </div>
        </div>
      </GlassPanel>

      {/* ۲. تیپ شناختی و معرفی یکی از مشاهیر هم‌مسیر */}
      <GlassPanel className="overflow-hidden p-6 sm:p-8">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              الگوی ذهنی و تیپ شخصیتی شناختی
            </div>
            <h3 className="text-xl font-bold text-foreground">{archetype.title}</h3>
            <p className="text-sm font-medium text-primary">{archetype.subtitle}</p>
            <p className="text-sm leading-7 text-foreground/90">{archetype.summary}</p>

            <div className="space-y-2 rounded-2xl border border-border/70 bg-card/75 p-4">
              <h4 className="text-sm font-semibold text-foreground">
                این الگو در رفتار روزمره چطور دیده می‌شود؟
              </h4>
              <ul className="space-y-2 text-sm leading-6 text-muted-foreground">
                {archetype.dailySigns.map((sign, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                    <span>{sign}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-border/80 bg-gradient-to-br from-[var(--atlas-blue)]/10 via-[var(--atlas-purple)]/10 to-[var(--atlas-turquoise)]/15 p-5 sm:p-6 lg:col-span-5">
            <div className="space-y-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--atlas-blue)] to-[var(--atlas-purple)] text-lg font-bold text-white shadow-md">
                  {archetype.famousFigure.initials}
                </div>
                <div>
                  <div className="text-xs font-medium text-muted-foreground">
                    چهرهٔ علمی و تاریخی هم‌مسیر با این تیپ فکری
                  </div>
                  <h4 className="text-lg font-bold text-foreground">
                    {archetype.famousFigure.name}
                  </h4>
                  <div className="text-xs text-muted-foreground">
                    {archetype.famousFigure.eraAndField}
                  </div>
                </div>
              </div>

              <blockquote className="rounded-2xl border border-border/60 bg-card/80 p-3.5 text-sm leading-6 text-foreground">
                «{archetype.famousFigure.quoteOrPrinciple}»
              </blockquote>

              <div className="space-y-2.5 text-sm leading-7 text-foreground/90">
                <p>{archetype.famousFigure.whyRelevant}</p>
                <p className="text-xs leading-6 text-muted-foreground">
                  <strong className="text-foreground">وجه مشترک فکری: </strong>
                  {archetype.famousFigure.sharedHabit}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-primary/25 bg-card/85 p-3.5 text-xs leading-6 text-foreground">
              <strong className="text-primary">پیشنهاد برای همراهی والدین: </strong>
              {archetype.famousFigure.parentTakeaway}
            </div>
          </div>
        </div>
      </GlassPanel>

      {/* ۳. نمودارهای ساده و قابل فهم */}
      <GlassPanel className="space-y-6 p-6 sm:p-8">
        <div className="space-y-1.5">
          <h3 className="text-xl font-bold text-foreground">تصویر کلی توانمندی‌ها در یک نگاه</h3>
          <p className="text-sm leading-6 text-muted-foreground">
            نمودار سمت راست توازن بین مهارت‌ها را نشان می‌دهد و نمودار سمت چپ جایگاه هر مهارت را بر اساس سطح دشواری سؤال‌هایی که فرزندتان در این نشست با موفقیت پشت سر گذاشته مرتب کرده است.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
          <div className="rounded-3xl border border-border/60 bg-card/65 p-4">
            <ReportRadar dimensions={radarDimensions} />
            <p className="mt-2 text-center text-xs text-muted-foreground">
              هر چه ضلع نمودار در یک جهت بازتر باشد، تسلط در آن مهارت در این نشست بیشتر بوده است.
            </p>
          </div>
          <ParentPercentileBars dimensions={barDimensions} />
        </div>
      </GlassPanel>

      {/* ۴. جمع‌بندی تحلیلی و مشاهدات نشست */}
      <GlassPanel className="space-y-5 p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <BookOpen className="h-5 w-5 text-primary" />
          <h3 className="text-xl font-bold text-foreground">تحلیل روایی و مشاهدات جلسه</h3>
        </div>

        <p className="rounded-2xl border border-border/70 bg-card/75 p-5 text-sm leading-8 text-foreground">
          {report.general_summary}
        </p>

        {report.clinician_notes && (
          <div className="rounded-2xl border border-primary/30 bg-primary/10 p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-primary">
              <MessageSquareHeart className="h-4 w-4" />
              یادداشت اختصاصی مشاور دربارهٔ این کارنامه
            </div>
            <p className="text-sm leading-7 text-foreground">{report.clinician_notes}</p>
          </div>
        )}

        {report.observed_highlights.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-foreground">آنچه در روند پاسخ‌گویی دیده شد</h4>
            <div className="grid gap-3 sm:grid-cols-2">
              {report.observed_highlights.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-border/70 bg-card/75 p-4 text-sm leading-7 text-foreground/90"
                >
                  {item}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-border/60 bg-muted/40 p-4 text-xs leading-6 text-muted-foreground">
          <strong className="text-foreground">یادآوری مهم دربارهٔ نحوهٔ تفسیر: </strong>
          {report.confidence_audit.coverage_summary} {report.confidence_audit.limitations_notice}
        </div>
      </GlassPanel>

      {/* ۵. بررسی عمیق تک‌تک ابعاد */}
      <GlassPanel className="space-y-6 p-6 sm:p-8">
        <div className="space-y-1">
          <h3 className="text-xl font-bold text-foreground">بررسی دقیق هر مهارت به‌صورت جداگانه</h3>
          <p className="text-sm text-muted-foreground">
            در این بخش می‌بینید هر مهارت دقیقاً به چه معناست، در مدرسه کجا به کار می‌آید و در خانه با چه کارهای ساده‌ای تقویت می‌شود.
          </p>
        </div>

        <div className="space-y-4">
          {sortedDims.map((dim: DimensionOverview) => {
            const narrative = narrativeByCode.get(dim.dimension_code)
            const guide = DIMENSION_PARENT_GUIDE[dim.dimension_code]
            const levelInfo = LEVEL_META[dim.interpretation_level] ?? LEVEL_META.COMPETENT

            return (
              <article
                key={dim.dimension_code}
                className="space-y-4 rounded-3xl border border-border/80 bg-card/80 p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-lg font-bold text-foreground">{dim.dimension_name}</h4>
                    {narrative?.lens && (
                      <p className="mt-1 text-xs text-muted-foreground">تمرکز این بُعد: {narrative.lens}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${levelInfo.badgeTone}`}
                    >
                      {narrative?.level_label ?? levelInfo.parentLabel}
                    </span>
                    <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground tabular-nums">
                      صدک {fa(dim.percentile_rank)} از ۱۰۰
                    </span>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2 rounded-2xl border border-border/60 bg-background/50 p-4">
                    <div className="text-xs font-semibold text-primary">نتیجهٔ فرزند شما در این مهارت</div>
                    <p className="text-sm leading-7 text-foreground/90">
                      {narrative?.family_reading || levelInfo.summaryHint}
                    </p>
                    {narrative?.relative_note && (
                      <p className="text-xs leading-6 text-muted-foreground">
                        {narrative.relative_note}
                      </p>
                    )}
                  </div>

                  {guide && (
                    <div className="space-y-2 rounded-2xl border border-border/60 bg-background/50 p-4">
                      <div className="text-xs font-semibold text-primary">این مهارت در زندگی و مدرسه چه نقشی دارد؟</div>
                      <p className="text-sm leading-7 text-foreground/90">{guide.everydayMeaning}</p>
                      <p className="text-xs leading-6 text-muted-foreground">
                        <strong className="text-foreground">در محیط مدرسه: </strong>
                        {guide.schoolConnection}
                      </p>
                    </div>
                  )}
                </div>

                {guide && (
                  <div className="rounded-2xl border border-border/60 bg-muted/35 p-4">
                    <div className="mb-2 text-xs font-semibold text-foreground">
                      سه تمرین ساده و بدون فشار در خانه برای این بُعد:
                    </div>
                    <ul className="space-y-1.5 text-xs leading-6 text-muted-foreground">
                      {guide.homeActivities.map((act, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-bold text-primary">{fa(idx + 1)}.</span>
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </GlassPanel>

      {/* ۶. نقاط قوت و فرصت‌های رشد */}
      <div className="grid gap-6 lg:grid-cols-2">
        <GlassPanel className="space-y-4 p-6">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
            <Award className="h-5 w-5" />
            <h3 className="text-lg font-bold">تکیه‌گاه‌ها و نقاط قوت اصلی</h3>
          </div>
          {report.strengths.length === 0 ? (
            <p className="text-sm leading-7 text-muted-foreground">
              در این نشست پروفایل فرزند شما در بیشتر مهارت‌ها نزدیک به هم بوده و هیچ بُعدی فاصلهٔ معناداری از بقیه نداشته است؛ در بخش‌های بعد پیشنهادهای متوازن برای هر ۵ مهارت آمده است.
            </p>
          ) : (
            <div className="space-y-3">
              {report.strengths.map((item) => (
                <div
                  key={item.dimension_code}
                  className="space-y-1.5 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4"
                >
                  <div className="text-sm font-bold text-foreground">{item.title}</div>
                  <p className="text-sm leading-7 text-foreground/90">{item.description}</p>
                </div>
              ))}
            </div>
          )}
        </GlassPanel>

        <GlassPanel className="space-y-4 p-6">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
            <TrendingUp className="h-5 w-5" />
            <h3 className="text-lg font-bold">زمینه‌های آماده برای رشد و تمرین</h3>
          </div>
          {report.growth_areas.length === 0 ? (
            <p className="text-sm leading-7 text-muted-foreground">
              در این نشست افت نگران‌کننده‌ای مشاهده نشده است. حفظ عادت حل مسئلهٔ متنوع و گفت‌وگو دربارهٔ روش فکر کردن، همین روند پایدار را تقویت می‌کند.
            </p>
          ) : (
            <div className="space-y-3">
              {report.growth_areas.map((item) => (
                <div
                  key={item.dimension_code}
                  className="space-y-1.5 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4"
                >
                  <div className="text-sm font-bold text-foreground">{item.title}</div>
                  <p className="text-sm leading-7 text-foreground/90">{item.description}</p>
                </div>
              ))}
            </div>
          )}
        </GlassPanel>
      </div>

      {/* ۷. برنامه عملی و گام‌های بعدی */}
      <GlassPanel className="space-y-6 p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <CalendarCheck className="h-5 w-5 text-primary" />
          <h3 className="text-xl font-bold text-foreground">نقشهٔ راه عملی در خانه و مدرسه</h3>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {report.next_experiments.length > 0 && (
            <div className="space-y-3 rounded-2xl border border-border/70 bg-card/80 p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Lightbulb className="h-4 w-4 text-primary" />
                آزمایش‌های کوچک خانگی (۲ تا ۴ هفتهٔ آینده)
              </div>
              <ul className="space-y-2.5 text-sm leading-7 text-foreground/90">
                {report.next_experiments.map((exp, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                      {fa(idx + 1)}
                    </span>
                    <span>{exp}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report.recommendations.length > 0 && (
            <div className="space-y-3 rounded-2xl border border-border/70 bg-card/80 p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                توصیه‌های همراهی با فرزند
              </div>
              <ul className="space-y-2.5 text-sm leading-7 text-foreground/90">
                {report.recommendations.map((rec, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" />
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </GlassPanel>
    </div>
  )
}
