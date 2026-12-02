import type { HTMLAttributes } from 'react'

interface Props extends HTMLAttributes<HTMLDivElement> {
  /** Adds a gentle lift on hover — for interactive cards only. */
  interactive?: boolean
}

export function GlassPanel({ className = '', interactive, ...rest }: Props) {
  return (
    <div
      {...rest}
      className={`glass rounded-[1.75rem] ${
        interactive ? 'transition duration-300 hover:-translate-y-0.5 hover:shadow-xl' : ''
      } ${className}`}
    />
  )
}
