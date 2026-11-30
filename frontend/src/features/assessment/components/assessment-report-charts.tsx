import type { DimensionOverview } from '../types/assessment.types'
import { abilityRatio, comfortWord, signed } from '../lib/report-reading'

const AXIS_COLORS: Record<string, string> = {
  logical_reasoning: 'text-chart-1',
  algorithmic_thinking: 'text-brand',
  problem_solving: 'text-chart-3',
  spatial_reasoning: 'text-chart-4',
  computational_thinking: 'text-chart-2',
}

interface AssessmentReportChartsProps {
  dimensions: DimensionOverview[]
}

export function FamilyAbilityBars({ dimensions }: AssessmentReportChartsProps) {
  const ranked = [...dimensions].sort((left, right) => right.ability_score - left.ability_score)
  return (
    <section className="space-y-3 rounded-2xl border border-border-subtle bg-card p-4" aria-label="نمودار قابل فهم پنج بخش">
      <h3 className="text-sm font-bold text-foreground">کدام بخش در این آزمون روان‌تر بود؟</h3>
      <p className="text-xs leading-relaxed text-muted-foreground">
        هر نوار یک جور فکر کردن است. هرچه پرتر باشد، در همین آزمون آن کار روان‌تر پیش رفته. این نمودار مقایسه با
        همکلاسی‌ها نیست.
      </p>
      <ul className="space-y-3">
        {ranked.map((item, index) => (
          <li key={item.dimension_code} className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="font-semibold text-foreground">
                {index + 1}. {item.dimension_name}
              </span>
              <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-foreground">
                {comfortWord(item.interpretation_level)}
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-border-subtle">
              <div
                className={`h-full rounded-full ${barClass(item.dimension_code)}`}
                style={{ width: `${Math.round(abilityRatio(item.ability_score) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function AssessmentReportCharts({ dimensions }: AssessmentReportChartsProps) {
  const ranked = [...dimensions].sort((left, right) => right.ability_score - left.ability_score)
  const maxEvidence = Math.max(1, ...dimensions.map((item) => item.evidence_count))

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <RadarChart dimensions={ranked} />
      <section className="space-y-3 rounded-2xl border border-border-subtle bg-card p-4">
        <h3 className="text-sm font-bold text-foreground">بازهٔ ۹۵ درصد هر بُعد</h3>
        <p className="text-xs leading-relaxed text-muted-foreground">
          نقطه، برآورد توانایی است. خط دو طرفش بازه‌ای است که با خطای همان بُعد ساخته شده. صفر، گویهٔ متوسط
          بانک است.
        </p>
        <ul className="space-y-3">
          {ranked.map((item) => (
            <IntervalRow key={item.dimension_code} item={item} />
          ))}
        </ul>
      </section>
      <section className="space-y-3 rounded-2xl border border-border-subtle bg-card p-4 lg:col-span-2">
        <h3 className="text-sm font-bold text-foreground">وزن شواهد و رتبهٔ مدل</h3>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ranked.map((item) => (
            <li key={item.dimension_code} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                <span>{item.dimension_name}</span>
                <span className="font-mono text-muted-foreground">
                  {item.evidence_count} گویه · رتبهٔ مدل {item.percentile_rank}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-border-subtle">
                <div
                  className={`h-full rounded-full ${barClass(item.dimension_code)}`}
                  style={{ width: `${Math.round((item.evidence_count / maxEvidence) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function RadarChart({ dimensions }: { dimensions: DimensionOverview[] }) {
  const size = 280
  const center = size / 2
  const radius = 96
  const polygon = dimensions
    .map((item, index) => point(index, dimensions.length, abilityRatio(item.ability_score), center, radius))
    .join(' ')
  const label = dimensions
    .map((item) => `${item.dimension_name} ${signed(item.ability_score)}`)
    .join('، ')

  return (
    <section className="rounded-2xl border border-border-subtle bg-card p-4">
      <h3 className="text-sm font-bold text-foreground">شکل پروفایل پنج‌بُعدی</h3>
      <p className="mt-1 text-xs text-muted-foreground">مرکز مقیاس، منفی ۳ و لبهٔ نمودار مثبت ۳ است. حلقهٔ میانی صفر است.</p>
      <svg className="mx-auto mt-2 size-full max-w-[280px]" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
        {[0.25, 0.5, 0.75, 1].map((ring) => (
          <polygon
            key={ring}
            points={ringPoints(dimensions.length, ring, center, radius)}
            className="fill-none stroke-border-subtle"
            strokeWidth="1"
          />
        ))}
        {dimensions.map((item, index) => {
          const [x, y] = point(index, dimensions.length, 1, center, radius).split(',').map(Number)
          return (
            <line
              key={item.dimension_code}
              x1={center}
              y1={center}
              x2={x}
              y2={y}
              className="stroke-border-subtle"
            />
          )
        })}
        <polygon points={polygon} className="fill-brand/20 stroke-brand" strokeWidth="2" />
        {dimensions.map((item, index) => {
          const [x, y] = point(index, dimensions.length, 1.18, center, radius).split(',').map(Number)
          return (
            <text
              key={item.dimension_code}
              x={x}
              y={y}
              textAnchor="middle"
              className="fill-foreground text-[10px] font-semibold"
            >
              {item.dimension_name}
            </text>
          )
        })}
      </svg>
    </section>
  )
}

function IntervalRow({ item }: { item: DimensionOverview }) {
  const start = abilityRatio(item.confidence_interval_low) * 100
  const end = abilityRatio(item.confidence_interval_high) * 100
  const mark = abilityRatio(item.ability_score) * 100
  return (
    <li className="space-y-1">
      <div className="flex items-center justify-between text-xs font-semibold text-foreground">
        <span>{item.dimension_name}</span>
        <span className="font-mono">
          {signed(item.confidence_interval_low)} تا {signed(item.confidence_interval_high)}
        </span>
      </div>
      <div className="relative h-3 rounded-full bg-border-subtle">
        <span className="absolute inset-y-0 left-1/2 w-px bg-foreground/30" />
        <span
          className={`absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full ${barClass(item.dimension_code)} opacity-80`}
          style={{ left: `${start}%`, width: `${Math.max(2, end - start)}%` }}
        />
        <span
          className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground"
          style={{ left: `${mark}%` }}
        />
      </div>
    </li>
  )
}

function barClass(code: string): string {
  const color = AXIS_COLORS[code] ?? 'text-brand'
  if (color === 'text-chart-1') return 'bg-chart-1'
  if (color === 'text-chart-2') return 'bg-chart-2'
  if (color === 'text-chart-3') return 'bg-chart-3'
  if (color === 'text-chart-4') return 'bg-chart-4'
  return 'bg-brand'
}

function ringPoints(count: number, ratio: number, center: number, radius: number): string {
  return Array.from({ length: count }, (_, index) => point(index, count, ratio, center, radius)).join(' ')
}

function point(index: number, count: number, ratio: number, center: number, radius: number): string {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / Math.max(1, count)
  const x = center + Math.cos(angle) * radius * ratio
  const y = center + Math.sin(angle) * radius * ratio
  return `${x},${y}`
}
