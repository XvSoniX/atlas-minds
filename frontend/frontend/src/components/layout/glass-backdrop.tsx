import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import '@/styles/glass.css'

export interface GlassBackdropProps {
  children: ReactNode
  className?: string
  /** Render the big translucent panels in the corners (default: true). */
  shapes?: boolean
}

/**
 * Full-height gradient canvas with frosted panels in the corners.
 * Shared by the landing page and every public page (login, register, ...).
 */
export function GlassBackdrop({ children, className, shapes = true }: GlassBackdropProps) {
  return (
    <div className={cn('glass-canvas', className)} data-slot="glass-backdrop">
      {shapes && (
        <>
          <div aria-hidden="true" className="glass-shape" data-shape="top-start" />
          <div aria-hidden="true" className="glass-shape" data-shape="top-end" data-tone="blue" />
          <div aria-hidden="true" className="glass-shape" data-shape="mid-start" />
        </>
      )}
      {children}
    </div>
  )
}
