import { useId } from 'react'
import { cn } from '@/lib/utils'
import '@/styles/glass.css'

export interface LogoProps {
  className?: string
  /** Accessible name. When omitted the mark is decorative (aria-hidden). */
  title?: string
}

/**
 * AtlasMind brand mark: four petals meeting at the centre.
 * Left petals are violet, right petals are blue → turquoise.
 */
export function Logo({ className, title }: LogoProps) {
  const uid = useId().replace(/:/g, '')
  const violet = `${uid}-violet`
  const teal = `${uid}-teal`
  const petal = 'M30.5 30.5C30.5 19 27 4.5 15.5 4.5C8 4.5 4 9.5 4 16.5C4 27 18 30.5 30.5 30.5Z'

  return (
    <svg
      viewBox="0 0 64 64"
      className={cn('logo', className)}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      data-slot="logo"
    >
      <defs>
        <linearGradient id={violet} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="oklch(0.62 0.2 292)" />
          <stop offset="1" stopColor="oklch(0.52 0.23 286)" />
        </linearGradient>
        <linearGradient id={teal} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="oklch(0.66 0.14 215)" />
          <stop offset="1" stopColor="oklch(0.78 0.13 190)" />
        </linearGradient>
      </defs>
      <path d={petal} fill={`url(#${violet})`} />
      <path d={petal} fill={`url(#${violet})`} transform="matrix(1 0 0 -1 0 64)" />
      <path d={petal} fill={`url(#${teal})`} transform="matrix(-1 0 0 1 64 0)" />
      <path d={petal} fill={`url(#${teal})`} transform="matrix(-1 0 0 -1 64 64)" />
    </svg>
  )
}

export interface BrandProps {
  className?: string
  logoClassName?: string
  textClassName?: string
}

/** Logo + "AtlasMind" wordmark. Always laid out left-to-right, like in the design. */
export function Brand({ className, logoClassName, textClassName }: BrandProps) {
  return (
    <span dir="ltr" className={cn('brand', className)} data-slot="brand">
      <Logo className={logoClassName} />
      <span className={cn('brand-text', textClassName)}>AtlasMind</span>
    </span>
  )
}
