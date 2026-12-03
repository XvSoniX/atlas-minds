import { Link } from 'react-router'
import { ArrowLeft, Compass, Lightbulb, Trophy, User, Users } from 'lucide-react'
import '@/styles/landing.css'

const CARDS = [
  {
    title: 'آشنایی با خود',
    text: 'بهتر خودت رو درک کن',
    Icon: Compass,
    bg: 'linear-gradient(145deg, oklch(0.68 0.17 262), oklch(0.5 0.22 275))',
  },
  {
    title: 'کشف استعدادها',
    text: 'توانایی‌هایت را بشناس',
    Icon: Lightbulb,
    bg: 'linear-gradient(145deg, oklch(0.85 0.12 190), oklch(0.68 0.12 205))',
  },
  {
    title: 'رشد و پیشرفت',
    text: 'مسیر پیشرفت خودت رو ببین',
    Icon: Trophy,
    bg: 'linear-gradient(145deg, oklch(0.72 0.17 300), oklch(0.55 0.22 285))',
  },
]

function Logo() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M30 30V8C16 6 6 14 6 24c0 4 3 6 8 6z" fill="oklch(0.55 0.22 295)" />
      <path d="M34 30V8c14-2 24 6 24 16 0 4-3 6-8 6z" fill="oklch(0.68 0.15 235)" />
      <path d="M30 34v22C16 58 6 50 6 40c0-4 3-6 8-6z" fill="oklch(0.55 0.2 275)" />
      <path d="M34 34v22c14 2 24-6 24-16 0-4-3-6-8-6z" fill="oklch(0.74 0.13 200)" />
    </svg>
  )
}

export function LandingView() {
  return (
    <div className="landing" data-slot="landing-view">
      <div
        className="landing-shape landing-deco"
        aria-hidden="true"
        style={{ width: 280, height: 200, top: -40, left: -60, transform: 'rotate(-12deg)' }}
      />
      <div
        className="landing-shape landing-deco"
        aria-hidden="true"
        style={{ width: 300, height: 240, top: -30, right: -80, transform: 'rotate(14deg)' }}
      />

      <div className="landing-page">
        <header className="landing-header">
          <Link to="/login" className="landing-pill landing-glass">
            <User size={22} aria-hidden="true" />
            ورود / ثبت‌نام
          </Link>
          <nav className="landing-nav" aria-label="منوی اصلی">
            <Link to="/home" aria-current="page">
              خانه
            </Link>
            <a href="#talents">استعدادها</a>
            <a href="#reports">گزارش‌ها</a>
            <a href="#about">درباره ما</a>
          </nav>
          <div className="landing-brand">
            <Logo />
            Mindatlas
          </div>
        </header>

        <main className="landing-hero">
          <h1 className="landing-title">Mindatlas</h1>
          <p className="landing-tagline" lang="en">
            Map Your Mind. Discover Your Potential.
          </p>
          <p className="landing-sub">نقشه‌ی ذهن خود را بساز و استعدادهایت را کشف کن.</p>
          <button type="button" className="landing-cta">
            شروع کن
            <ArrowLeft size={24} aria-hidden="true" />
          </button>
        </main>

        <section className="landing-grid" aria-label="مسیرهای اصلی">
          {CARDS.map(({ title, text, Icon, bg }) => (
            <a key={title} href="#start" className="landing-card landing-glass">
              <span className="landing-icon" style={{ background: bg }}>
                <Icon aria-hidden="true" />
              </span>
              <span className="landing-text">
                <h3>{title}</h3>
                <p>{text}</p>
              </span>
              <span className="landing-go">
                <ArrowLeft aria-hidden="true" />
              </span>
            </a>
          ))}
        </section>

        <section className="landing-strip landing-glass" aria-label="جامعه کاربران">
          <Users aria-hidden="true" />
          <p>هزاران نوجوان در مسیر کشف استعدادهایشان همراه ما هستند!</p>
          <div className="landing-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        </section>
      </div>
    </div>
  )
}

export default LandingView
