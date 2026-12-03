import type { HTMLAttributes, ReactNode } from 'react'
import { AlertTriangle, Loader2, RefreshCw, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import '@/styles/panel.css'

export interface PanelErrorLike {
  status: number
  title: string
}

export function PanelHeading({
  eyebrow,
  title,
  description,
  actions,
  meta,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
  /** Small chip rendered next to the actions (date, scope, ...). */
  meta?: ReactNode
}) {
  return (
    <header className="panel-heading">
      <div>
        {eyebrow && (
          <span className="panel-eyebrow">
            <span aria-hidden className="size-1.5 rounded-full bg-current" />
            {eyebrow}
          </span>
        )}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {(actions || meta) && (
        <div className="panel-heading-aside">
          {meta}
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
    </header>
  )
}

export function PanelCard({
  className,
  children,
  ...rest
}: { className?: string; children: ReactNode } & HTMLAttributes<HTMLElement>) {
  return (
    <section {...rest} className={cn('panel-card glass', className)}>
      {children}
    </section>
  )
}

export function PanelSectionTitle({
  icon: Icon,
  title,
  description,
  actions,
  className,
}: {
  icon?: LucideIcon
  title: string
  description?: string
  actions?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('mb-4 flex flex-wrap items-start justify-between gap-3', className)}>
      <div className="flex items-start gap-3">
        {Icon && (
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Icon size={19} strokeWidth={1.8} />
          </span>
        )}
        <div>
          <h2 className="text-base font-bold">{title}</h2>
          {description && (
            <p className="mt-0.5 text-xs leading-7 text-muted-foreground">{description}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export type PanelBadgeTone = 'critical' | 'warning' | 'ok' | 'info' | 'muted'

export type PanelStatTone = 'purple' | 'teal' | 'orange' | 'blue' | 'green'

export function PanelBadge({
  tone = 'muted',
  children,
}: {
  tone?: PanelBadgeTone
  children?: ReactNode
}) {
  return (
    <span className="panel-badge" data-tone={tone}>
      {children}
    </span>
  )
}

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  tone = 'purple',
}: {
  label: string
  value: string
  icon?: LucideIcon
  hint?: string
  tone?: PanelStatTone
}) {
  return (
    <div className="panel-stat glass">
      {Icon && (
        <span className="stat-icon" data-tone={tone} aria-hidden>
          <Icon size={22} strokeWidth={1.8} />
        </span>
      )}
      <span className="panel-stat-body">
        <span className="panel-stat-label">{label}</span>
        <span className="panel-stat-value">{value}</span>
        {hint && <span className="panel-stat-hint">{hint}</span>}
      </span>
    </div>
  )
}

function messageFor(error: PanelErrorLike): string {
  if (error.status === 403) return 'دسترسی شما به این بخش مجاز نیست.'
  if (error.status === 401) return 'نشست شما منقضی شده است. دوباره وارد شوید.'
  if (error.status === 0) return 'ارتباط با سرور برقرار نشد. اتصال شبکه را بررسی کنید.'
  return error.title
}

/** Unified loading / error / empty / content switch used by every panel page. */
export function PanelState({
  loading,
  error,
  onRetry,
  isEmpty,
  emptyTitle = 'چیزی برای نمایش نیست',
  emptyHint,
  icon: EmptyIcon,
  children,
}: {
  loading?: boolean
  error?: PanelErrorLike | null
  onRetry?: () => void
  isEmpty?: boolean
  emptyTitle?: string
  emptyHint?: string
  icon?: LucideIcon
  children?: ReactNode
}) {
  if (loading) {
    return (
      <div
        role="status"
        className="flex items-center justify-center gap-2 py-14 text-muted-foreground"
      >
        <Loader2 className="animate-spin" size={18} />
        در حال بارگذاری…
      </div>
    )
  }

  if (error) {
    return (
      <div role="alert" className="panel-note flex flex-col items-start gap-3">
        <span className="flex items-center gap-2 text-destructive">
          <AlertTriangle size={17} />
          {messageFor(error)}
        </span>
        {onRetry && error.status !== 401 && (
          <Button variant="outline" size="sm" onClick={onRetry} data-icon="inline-start">
            <RefreshCw />
            تلاش دوباره
          </Button>
        )}
      </div>
    )
  }

  if (isEmpty) {
    return (
      <div className="flex flex-col items-center gap-2 py-14 text-center">
        {EmptyIcon && (
          <span className="grid size-12 place-items-center rounded-2xl bg-muted/60 text-muted-foreground">
            <EmptyIcon size={22} strokeWidth={1.6} />
          </span>
        )}
        <p className="font-medium">{emptyTitle}</p>
        {emptyHint && <p className="text-sm text-muted-foreground">{emptyHint}</p>}
      </div>
    )
  }

  return <>{children}</>
}
