import { useState } from 'react'
import { FlaskConical } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { TechnicalAudit } from '../types/assessment.types'
import { signed } from '../lib/report-reading'

interface AssessmentTechnicalPanelProps {
  audit: TechnicalAudit
}

export function AssessmentTechnicalPanel({ audit }: AssessmentTechnicalPanelProps) {
  const [open, setOpen] = useState(false)

  return (
    <section className="rounded-2xl border border-border-subtle bg-surface-subtle p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-foreground">چرا این جمع‌بندی گفته شد؟</h3>
          <p className="text-xs text-muted-foreground">{audit.claim_title}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-xl text-xs"
          aria-expanded={open}
          aria-controls="technical-audit"
          onClick={() => setOpen((current) => !current)}
        >
          <FlaskConical className="size-3.5" />
          <span>{open ? 'بستن جزئیات فنی' : 'جزئیات فنی'}</span>
        </Button>
      </div>

      {open && (
        <div id="technical-audit" className="mt-4 space-y-4">
          <p className="rounded-xl border border-border-subtle bg-card/80 p-3 text-xs leading-relaxed text-foreground">
            {audit.method_summary}
          </p>
          <ol className="space-y-2">
            {audit.session_steps.map((step) => (
              <li key={step.step} className="rounded-xl border border-dashed border-border-subtle bg-card/70 p-3">
                <p className="text-xs font-bold text-foreground">{step.step}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{step.detail}</p>
              </li>
            ))}
          </ol>
          <article className="rounded-xl border border-brand/30 bg-brand-subtle/40 p-3">
            <h4 className="text-xs font-bold text-foreground">حکم توانمندی نسبی</h4>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{audit.ranking_explanation}</p>
          </article>
          <div className="space-y-3">
            {audit.dimensions.map((dimension) => (
              <article key={dimension.dimension_code} className="rounded-xl border border-border-subtle bg-card p-3">
                <header className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-foreground">{dimension.dimension_name}</h4>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    θ {signed(dimension.ability_score)} · SE {dimension.uncertainty} ·{' '}
                    {signed(dimension.confidence_interval_low)} تا {signed(dimension.confidence_interval_high)}
                  </p>
                </header>
                <ol className="mt-2 space-y-1.5">
                  {dimension.steps.map((step) => (
                    <li key={step.step} className="text-xs leading-relaxed text-muted-foreground">
                      <span className="font-semibold text-foreground">{step.step}: </span>
                      {step.detail}
                    </li>
                  ))}
                </ol>
                <p className="mt-2 text-xs font-medium text-foreground">{dimension.verdict}</p>
              </article>
            ))}
          </div>
          <ul className="list-inside list-disc space-y-1 text-xs leading-relaxed text-muted-foreground">
            {audit.caveats.map((caveat) => (
              <li key={caveat}>{caveat}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
