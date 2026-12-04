import { useId } from 'react'
import { GlassPanel } from '@/components/atlas/GlassPanel'
import { fa } from './format'

export interface DimensionScore {
  key: string
  label: string
  /** 0–100 */
  score: number
  /** 95% confidence interval, 0–100 */
  ci?: [number, number]
}

const clamp = (n: number) => Math.max(0, Math.min(100, n))

/** Pure-SVG radar (no chart dependency). Needs ≥3 dimensions. */
export function ReportRadar({ dimensions }: { dimensions: DimensionScore[] }) {
  const uid = useId()
  const n = dimensions.length
  if (n < 3) return null
  const cx = 200, cy = 170, R = 100, LR = 124
  const pt = (i: number, v: number, r = R) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n
    return [cx + Math.cos(a) * r * (v / 100), cy + Math.sin(a) * r * (v / 100)] as const
  }
  const poly = (vals: number[]) => vals.map((v, i) => pt(i, v).join(',')).join(' ')
  const labelPos = (i: number) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n
    const c = Math.cos(a)
    return { x: cx + c * LR, y: cy + Math.sin(a) * LR + 4, anchor: Math.abs(c) < 0.2 ? 'middle' : c > 0 ? 'start' : 'end' }
  }
  const summary = dimensions.map((d) => `${d.label}: ${fa(d.score)}`).join('، ')

  return (
    <svg viewBox="0 0 400 340" role="img" aria-label={`نمودار راداری ابعاد. ${summary}`} className="mx-auto w-full max-w-[28rem]">
      <defs>
        <linearGradient id={`${uid}-fill`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--atlas-blue)" stopOpacity="0.55" />
          <stop offset="0.6" stopColor="var(--atlas-purple)" stopOpacity="0.45" />
          <stop offset="1" stopColor="var(--atlas-turquoise)" stopOpacity="0.45" />
        </linearGradient>
      </defs>
      {[25, 50, 75, 100].map((r) => (
        <polygon key={r} points={poly(Array(n).fill(r))} fill="none" stroke="var(--border)" strokeWidth="1" />
      ))}
      {dimensions.map((_, i) => {
        const [x, y] = pt(i, 100)
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--border)" />
      })}
      <polygon points={poly(dimensions.map((d) => clamp(d.score)))} fill={`url(#${uid}-fill)`} stroke="var(--atlas-blue)" strokeWidth="2.5" strokeLinejoin="round" />
      {dimensions.map((d, i) => {
        const [x, y] = pt(i, clamp(d.score))
        return <circle key={d.key} cx={x} cy={y} r="5" fill="#fff" stroke="var(--atlas-purple)" strokeWidth="3" />
      })}
      {dimensions.map((d, i) => {
        const p = labelPos(i)
        return (
          <text key={d.key} x={p.x} y={p.y} textAnchor={p.anchor as 'start' | 'middle' | 'end'} fontSize="13" fill="var(--foreground)">
            {d.label}
          </text>
        )
      })}
    </svg>
  )
}

/** Readable list: bar for the score plus a whisker for the 95% CI. */
export function DimensionBars({ dimensions }: { dimensions: DimensionScore[] }) {
  return (
    <ul className="space-y-4">
      {dimensions.map((d) => (
        <li key={d.key}>
          <div className="mb-1.5 flex items-baseline justify-between text-sm">
            <span className="font-medium">{d.label}</span>
            <span className="tabular-nums text-muted-foreground">
              {fa(d.score)}
              {d.ci && ` (${fa(d.ci[0])}–${fa(d.ci[1])})`}
            </span>
          </div>
          <div className="relative h-3 rounded-full bg-muted/70" role="img" aria-label={`${d.label}: ${fa(d.score)} از ۱۰۰`}>
            <div
              className="absolute inset-y-0 start-0 rounded-full bg-gradient-to-l from-[var(--atlas-turquoise)] via-[var(--atlas-blue)] to-[var(--atlas-purple)] transition-[width] duration-700"
              style={{ width: `${clamp(d.score)}%` }}
            />
            {d.ci && (
              <div
                aria-hidden
                className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-foreground/25"
                style={{ insetInlineStart: `${clamp(d.ci[0])}%`, width: `${Math.max(0, clamp(d.ci[1]) - clamp(d.ci[0]))}%` }}
              />
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}

export function ReportSummaryCard({ dimensions }: { dimensions: DimensionScore[] }) {
  return (
    <GlassPanel className="grid gap-8 p-6 sm:p-8 md:grid-cols-2 md:items-center">
      <ReportRadar dimensions={dimensions} />
      <DimensionBars dimensions={dimensions} />
    </GlassPanel>
  )
}

export interface ParentBarDimension {
  key: string
  label: string
  percentile: number
  levelLabel: string
  evidenceCount: number
}

/** Parent-friendly horizontal progress bars with percentile ranking and qualitative tier. */
export function ParentPercentileBars({ dimensions }: { dimensions: ParentBarDimension[] }) {
  return (
    <ul className="space-y-4">
      {dimensions.map((d) => {
        const pct = clamp(d.percentile)
        return (
          <li key={d.key} className="rounded-2xl border border-border/60 bg-card/70 p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-foreground">{d.label}</span>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                  {d.levelLabel}
                </span>
                <span className="tabular-nums text-xs font-semibold text-muted-foreground">
                  صدک {fa(pct)} از ۱۰۰
                </span>
              </div>
            </div>
            <div
              className="relative h-3.5 overflow-hidden rounded-full bg-muted/80"
              role="img"
              aria-label={`${d.label}: صدک ${fa(pct)} از ۱۰۰`}
            >
              <div
                className="absolute inset-y-0 start-0 rounded-full bg-gradient-to-l from-[var(--atlas-turquoise)] via-[var(--atlas-blue)] to-[var(--atlas-purple)] transition-[width] duration-700"
                style={{ width: `${pct}%` }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Simple SVG circular ring gauge for KPI cards. */
export function RadialScoreRing({
  value,
  label,
  size = 84,
}: {
  value: number
  label: string
  size?: number
}) {
  const uid = useId()
  const pct = clamp(value)
  const stroke = 8
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - pct / 100)

  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label}: ${fa(pct)} درصد`}>
        <defs>
          <linearGradient id={`${uid}-ring`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--atlas-blue)" />
            <stop offset="0.55" stopColor="var(--atlas-purple)" />
            <stop offset="1" stopColor="var(--atlas-turquoise)" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${uid}-ring)`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="absolute text-sm font-bold tabular-nums text-foreground">{fa(pct)}٪</span>
    </div>
  )
}

export interface ClinicalBandItem {
  key: string
  label: string
  theta: number
  ciLow: number
  ciHigh: number
  se: number
  evidence: number
}

/** Psychometric forest-plot chart for Counselors on the [-3, +3] logit scale. */
export function ClinicalErrorBandChart({ dimensions }: { dimensions: ClinicalBandItem[] }) {
  if (!dimensions.length) return null
  const width = 560
  const rowH = 44
  const padTop = 28
  const padBottom = 34
  const leftX = 140
  const rightX = 528
  const height = padTop + dimensions.length * rowH + padBottom

  const toX = (theta: number) => {
    const clamped = Math.max(-3, Math.min(3, theta))
    return leftX + ((clamped + 3) / 6) * (rightX - leftX)
  }

  const ticks = [-3, -2, -1, 0, 1, 2, 3]

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[460px]"
        role="img"
        aria-label="نمودار برآورد توانایی تتا و بازه اطمینان ۹۵ درصد روی مقیاس منفی ۳ تا مثبت ۳"
      >
        {ticks.map((t) => {
          const x = toX(t)
          const isZero = t === 0
          return (
            <g key={t}>
              <line
                x1={x}
                y1={padTop - 8}
                x2={x}
                y2={height - padBottom}
                stroke={isZero ? 'var(--atlas-purple)' : 'var(--border)'}
                strokeWidth={isZero ? 1.5 : 1}
                strokeDasharray={isZero ? '4 3' : undefined}
              />
              <text
                x={x}
                y={height - 12}
                textAnchor="middle"
                fontSize="11"
                fill="var(--muted-foreground)"
              >
                {t > 0 ? `+${fa(t)}` : t < 0 ? `−${fa(Math.abs(t))}` : '۰'}
              </text>
            </g>
          )
        })}

        {dimensions.map((d, idx) => {
          const y = padTop + idx * rowH + rowH / 2
          const xLow = toX(d.ciLow)
          const xHigh = toX(d.ciHigh)
          const xMean = toX(d.theta)
          return (
            <g key={d.key}>
              <line
                x1={leftX}
                y1={y}
                x2={rightX}
                y2={y}
                stroke="var(--border)"
                strokeOpacity="0.45"
                strokeWidth="1"
              />
              <text
                x={leftX - 10}
                y={y + 4}
                textAnchor="end"
                fontSize="12"
                fontWeight="600"
                fill="var(--foreground)"
              >
                {d.label}
              </text>
              <line
                x1={xLow}
                y1={y}
                x2={xHigh}
                y2={y}
                stroke="var(--atlas-blue)"
                strokeWidth="4"
                strokeLinecap="round"
                strokeOpacity="0.45"
              />
              <line x1={xLow} y1={y - 6} x2={xLow} y2={y + 6} stroke="var(--atlas-blue)" strokeWidth="2" />
              <line x1={xHigh} y1={y - 6} x2={xHigh} y2={y + 6} stroke="var(--atlas-blue)" strokeWidth="2" />
              <circle cx={xMean} cy={y} r="5.5" fill="var(--atlas-purple)" stroke="#fff" strokeWidth="2" />
            </g>
          )
        })}

        <text x={(leftX + rightX) / 2} y={14} textAnchor="middle" fontSize="11" fill="var(--muted-foreground)">
          مقیاس توانایی مدل (θ) همراه با بازهٔ اطمینان ۹۵٪
        </text>
      </svg>
    </div>
  )
}
