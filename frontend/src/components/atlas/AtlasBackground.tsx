/** Fixed decorative backdrop: lavender → blue → turquoise wash, glass tiles, sparkles, dot grid. */
const Sparkle = ({ className }: { className: string }) => (
  <svg viewBox="0 0 24 24" className={`animate-atlas-float absolute ${className}`} fill="currentColor">
    <path d="M12 0c.8 6.2 5.8 11.2 12 12-6.2.8-11.2 5.8-12 12-.8-6.2-5.8-11.2-12-12C6.2 11.2 11.2 6.2 12 0z" />
  </svg>
)

export function AtlasBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-background">
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(135deg, var(--atlas-bg-1) 0%, var(--atlas-bg-2) 48%, var(--atlas-bg-3) 100%)' }}
      />
      {/* big soft translucent shapes in the corners */}
      <div className="absolute -top-40 -start-32 size-[34rem] rounded-[6rem] bg-white/30 blur-sm" />
      <div className="absolute -end-24 top-24 size-[22rem] rotate-12 rounded-[4rem] bg-[var(--atlas-blue)]/10" />

      {/* glass tiles */}
      <div className="glass animate-atlas-float absolute top-[16%] start-[6%] hidden size-32 -rotate-12 rounded-[2rem] sm:block" />
      <div className="glass animate-atlas-float absolute top-[20%] end-[6%] hidden size-32 rotate-12 rounded-[2rem] [animation-delay:-4s] sm:block" />

      {/* orbs */}
      <div className="absolute top-[38%] start-[14%] size-5 rounded-full bg-gradient-to-br from-[var(--atlas-purple)] to-[var(--atlas-blue)]" />
      <div className="absolute top-[44%] end-[8%] size-4 rounded-full bg-gradient-to-br from-[var(--atlas-blue)] to-[var(--atlas-turquoise)]" />

      {/* sparkles */}
      <Sparkle className="top-[12%] end-[34%] w-6 text-[var(--atlas-blue)]" />
      <Sparkle className="top-[34%] start-[22%] w-4 text-[var(--atlas-purple)] [animation-delay:-3s]" />
      <Sparkle className="top-[58%] end-[20%] w-4 text-[var(--atlas-purple)] [animation-delay:-6s]" />

      {/* dot grid */}
      <div
        className="absolute bottom-[22%] end-[4%] hidden h-24 w-24 opacity-50 md:block"
        style={{
          backgroundImage: 'radial-gradient(var(--atlas-purple) 3px, transparent 3.5px)',
          backgroundSize: '24px 24px',
        }}
      />
    </div>
  )
}
