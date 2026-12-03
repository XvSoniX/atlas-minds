import { fa } from './format'

interface Props {
  /** 1-based number of the question being shown. */
  current: number
  /** Omit for adaptive tests of unknown length — a soft, non-numeric indicator is shown instead. */
  total?: number
}

/** Quiet progress indicator. No timer, no countdown, no red — nothing that adds pressure. */
export function CalmProgress({ current, total }: Props) {
  const pct = total ? Math.min(100, Math.round(((current - 1) / total) * 100)) : undefined
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{total ? `سؤال ${fa(current)} از ${fa(total)}` : `سؤال ${fa(current)}`}</span>
        {pct !== undefined && <span aria-hidden>{fa(pct)}٪</span>}
      </div>
      <div
        role="progressbar"
        aria-label="پیشرفت آزمون"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={total ? current - 1 : undefined}
        className="h-2.5 overflow-hidden rounded-full bg-muted/70"
      >
        <div
          className={`h-full rounded-full bg-gradient-to-l from-[var(--atlas-turquoise)] via-[var(--atlas-blue)] to-[var(--atlas-purple)] transition-[width] duration-700 ease-out ${
            pct === undefined ? 'w-1/3 animate-atlas-float' : ''
          }`}
          style={pct === undefined ? undefined : { width: `${Math.max(pct, 4)}%` }}
        />
      </div>
    </div>
  )
}
