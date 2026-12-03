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
