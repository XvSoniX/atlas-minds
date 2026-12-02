import { Star } from 'lucide-react'

/** Four-point sparkle used as a floating accent. */
export function Sparkle({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`landing-sparkle ${className ?? ''}`}
      style={style}
    >
      <path
        d="M12 0Q13.4 10.6 24 12Q13.4 13.4 12 24Q10.6 13.4 0 12Q10.6 10.6 12 0Z"
        fill="currentColor"
      />
    </svg>
  )
}

/** Decorative glass cards, orbs, sparkles and the dotted grid from the design. */
export function LandingDecor() {
  return (
    <div className="landing-decor" aria-hidden="true">
      <div className="landing-float landing-float--star glass">
        <Star strokeWidth={2.6} />
      </div>
      <span className="landing-orb landing-orb--violet" />

      <div className="landing-float landing-float--bars glass">
        <span className="landing-bar landing-bar--1" />
        <span className="landing-bar landing-bar--2" />
        <span className="landing-bar landing-bar--3" />
      </div>
      <span className="landing-orb landing-orb--blue" />

      <Sparkle className="landing-sparkle--a" />
      <Sparkle className="landing-sparkle--b" />
      <Sparkle className="landing-sparkle--c" />
      <Sparkle className="landing-sparkle--d" />

      <div className="landing-dotgrid">
        {Array.from({ length: 12 }, (_, i) => (
          <i key={i} />
        ))}
      </div>
    </div>
  )
}

/** Solid three-person icon for the community strip. */
export function CommunityIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 48" aria-hidden="true" className={className} fill="currentColor">
      <circle cx="32" cy="13" r="9" />
      <path d="M14 46c0-10 8-17 18-17s18 7 18 17c0 1.1-.9 2-2 2H16c-1.1 0-2-.9-2-2Z" />
      <circle cx="11" cy="19" r="6.5" />
      <path d="M0 40c0-6.6 4.6-11.5 11-11.5 1.7 0 3.2.3 4.5.9C11 32.7 8.5 37 8.5 42.5c0 1.7.3 3.3.8 4.8H2c-1.1 0-2-.9-2-2V40Z" />
      <circle cx="53" cy="19" r="6.5" />
      <path d="M64 40c0-6.6-4.6-11.5-11-11.5-1.7 0-3.2.3-4.5.9C53 32.7 55.5 37 55.5 42.5c0 1.7-.3 3.3-.8 4.8H62c1.1 0 2-.9 2-2V40Z" />
    </svg>
  )
}
