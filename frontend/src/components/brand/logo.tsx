import { cn } from '@/lib/utils'
import markUrl from '@/assets/brand/atlasmind-mark.png'
import '@/styles/glass.css'

export interface LogoProps {
  className?: string
  /** Accessible name. When omitted the mark is decorative (aria-hidden). */
  title?: string
}

/**
 * AtlasMind brand mark — the star-and-swoosh artwork from the supplied logo
 * image, keyed to a transparent background.
 */
export function Logo({ className, title }: LogoProps) {
  return (
    <img
      src={markUrl}
      className={cn('logo', className)}
      alt={title ?? ''}
      aria-hidden={title ? undefined : true}
      data-slot="logo"
    />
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
