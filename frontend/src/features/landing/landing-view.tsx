import { useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Lightbulb, Trophy, User } from 'lucide-react'
import { Brand } from '@/components/brand'
import { GlassBackdrop } from '@/components/layout/glass-backdrop'
import { BRAND, ROUTE_PATHS } from '@/config'
import { CommunityIcon, LandingDecor } from './landing-decor'
import '@/styles/landing.css'
import { useAuth } from '@/features/auth'

/** Tilted compass needle, drawn to match the design (no outer ring). */
function CompassIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path
        d="M16.6 5.5c.9-.4 1.6.3 1.2 1.2l-3 7.2c-.2.5-.6.9-1.1 1.1l-7.2 3c-.9.4-1.6-.3-1.2-1.2l3-7.2c.2-.5.6-.9 1.1-1.1l7.2-3Z"
        strokeLinejoin="round"
        transform="rotate(8 12 12)"
      />
      <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  )
}

const NAV = [
  { label: 'خانه', to: ROUTE_PATHS.HOME, current: true },
  { label: 'استعدادها', to: '#talents' },
  { label: 'گزارش‌ها', to: '#reports' },
  { label: 'درباره ما', to: '#about' },
  { label: 'ورود / ثبت‌نام', to: ROUTE_PATHS.LOGIN },
]

const CARDS = [
  {
    title: 'آشنایی با خود',
    text: 'بهتر خودت رو درک کن',
    icon: <CompassIcon />,
    bg: 'linear-gradient(145deg, oklch(0.66 0.18 262), oklch(0.52 0.22 270))',
  },
  {
    title: 'کشف استعدادها',
    text: 'توانایی‌هایت را بشناس',
    icon: <Lightbulb aria-hidden="true" />,
    bg: 'linear-gradient(145deg, oklch(0.84 0.12 192), oklch(0.7 0.12 208))',
  },
  {
    title: 'رشد و پیشرفت',
    text: 'مسیر پیشرفت خودت رو ببین',
    icon: <Trophy aria-hidden="true" />,
    bg: 'linear-gradient(145deg, oklch(0.7 0.17 300), oklch(0.56 0.22 288))',
  },
]

const COMMUNITY_MESSAGES = [
  'هزاران نوجوان در مسیر کشف استعدادهایشان همراه ما هستند!',
  'شناخت احساسات، اولین قدم برای رشد و آرامش دانش‌آموز است.',
  'هر دانش‌آموز با سرعت و توانایی‌های ویژهٔ خودش رشد می‌کند.',
]

export function LandingView() {
  const { status } = useAuth()
  const [messageIndex, setMessageIndex] = useState(0)
  return (
    <GlassBackdrop className="landing" shapes>
      <LandingDecor />

      <div className="landing-page" data-slot="landing-view">
        <header className="landing-header">
          <Link to={status === 'authenticated' ? ROUTE_PATHS.PROFILE : ROUTE_PATHS.LOGIN} className="landing-pill glass">
            <User aria-hidden="true" />
            {status === 'authenticated' ? 'پروفایل کاربری' : 'پروفایل'}
          </Link>

          <nav className="landing-nav" aria-label="منوی اصلی">
            {NAV.map(({ label, to, current }) =>
              to.startsWith('#') ? (
                <a key={label} href={to}>
                  {label}
                </a>
              ) : (
                <Link key={label} to={to} aria-current={current ? 'page' : undefined}>
                  {label}
                </Link>
              ),
            )}
          </nav>

          <Link to={ROUTE_PATHS.HOME} className="landing-brand" aria-label={BRAND.NAME}>
            <Brand />
          </Link>
        </header>

        <main className="landing-hero">
          <h1 className="landing-title">{BRAND.NAME}</h1>
          <p className="landing-tagline" lang="en" dir="ltr">
            {BRAND.TAGLINE}
          </p>
          <p className="landing-sub">{BRAND.SLOGAN_FA}</p>
          <Link to={ROUTE_PATHS.ASSESSMENT} className="landing-cta gradient-button">
            <ArrowRight aria-hidden="true" />
            شروع کن
          </Link>
        </main>

        <section className="landing-grid" aria-label="مسیرهای اصلی">
          {CARDS.map(({ title, text, icon, bg }) => (
            <Link key={title} to={ROUTE_PATHS.ASSESSMENT} className="landing-card glass">
              <span className="landing-icon" style={{ background: bg }}>
                {icon}
              </span>
              <span className="landing-text">
                <h3>{title}</h3>
                <p>{text}</p>
              </span>
              <span className="landing-go" aria-hidden="true">
                <ArrowRight />
              </span>
            </Link>
          ))}
        </section>

        <section className="landing-strip glass" aria-label="جامعه کاربران">
          <CommunityIcon className="landing-strip-icon" />
          <span className="landing-strip-divider" aria-hidden="true" />
          <p aria-live="polite">{COMMUNITY_MESSAGES[messageIndex]}</p>
          <div className="landing-dots" aria-label="پیام‌های جامعه کاربران">
            {COMMUNITY_MESSAGES.map((message, index) => (
              <button key={message} type="button" className={index === messageIndex ? 'active' : ''}
                aria-label={`نمایش پیام ${index + 1}`} aria-pressed={index === messageIndex}
                onClick={() => setMessageIndex(index)} />
            ))}
          </div>
        </section>
      </div>
    </GlassBackdrop>
  )
}
