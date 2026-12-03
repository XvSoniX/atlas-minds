import { useId } from 'react'
import { Button } from '@/components/ui/button'
import { GlassPanel } from '@/components/atlas/GlassPanel'
import { CalmProgress } from './CalmProgress'
import { DiagramView } from './DiagramView'

export interface Choice {
  id: string
  label: string
}

interface Props {
  index: number // 1-based
  total?: number
  prompt: string
  diagram?: { src: string; alt: string } | null
  choices: Choice[]
  selectedId: string | null
  onSelect: (id: string) => void
  onSubmit: () => void
  submitting?: boolean
  submitLabel?: string
}

/**
 * One question per screen. Re-mounting on `index` (via key) replays a soft entrance transition,
 * so moving between items feels like a gentle page turn.
 */
export function QuestionStage({
  index,
  total,
  prompt,
  diagram,
  choices,
  selectedId,
  onSelect,
  onSubmit,
  submitting,
  submitLabel = 'تأیید و ادامه',
}: Props) {
  const name = useId()
  return (
    <div className="mx-auto w-full max-w-[42rem] space-y-6">
      <CalmProgress current={index} total={total} />

      <GlassPanel key={index} className="animate-atlas-step-in space-y-6 p-6 sm:p-8">
        <h2 className="text-balance text-xl font-semibold leading-9 sm:text-2xl sm:leading-10">{prompt}</h2>

        {diagram && <DiagramView src={diagram.src} alt={diagram.alt} />}

        <fieldset className="space-y-3" disabled={submitting}>
          <legend className="sr-only">گزینه‌ها</legend>
          {choices.map((c) => (
            <label key={c.id} className="block cursor-pointer">
              <input
                type="radio"
                name={name}
                value={c.id}
                checked={selectedId === c.id}
                onChange={() => onSelect(c.id)}
                className="peer sr-only"
              />
              <span
                className="flex min-h-14 items-center gap-3 rounded-2xl border border-white/70 bg-white/60 px-4 py-3 text-base shadow-sm transition duration-200
                  hover:-translate-y-0.5 hover:bg-white/90 hover:shadow-md
                  peer-focus-visible:ring-4 peer-focus-visible:ring-ring/40
                  peer-checked:border-[var(--atlas-blue)] peer-checked:bg-white peer-checked:shadow-lg peer-checked:ring-2 peer-checked:ring-[var(--atlas-blue)]/40
                  dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10 dark:peer-checked:bg-white/15"
              >
                <span
                  aria-hidden
                  className="grid size-6 shrink-0 place-items-center rounded-full border-2 border-[var(--atlas-blue)]/50 transition"
                >
                  <span
                    className={`size-3 rounded-full bg-gradient-to-br from-[var(--atlas-blue)] to-[var(--atlas-purple)] transition-transform ${
                      selectedId === c.id ? 'scale-100' : 'scale-0'
                    }`}
                  />
                </span>
                <span className="leading-7">{c.label}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <Button
          type="button"
          size="lg"
          className="question-submit h-12 w-full rounded-full bg-gradient-to-l from-[var(--atlas-blue)] to-[var(--atlas-turquoise)] text-base text-white shadow-lg shadow-[var(--atlas-blue)]/35 transition hover:-translate-y-0.5 hover:shadow-xl disabled:opacity-50"
          disabled={!selectedId || submitting}
          onClick={onSubmit}
        >
          {submitting ? 'در حال ثبت…' : submitLabel}
        </Button>
      </GlassPanel>
    </div>
  )
}
