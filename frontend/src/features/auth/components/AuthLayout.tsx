import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Compass, Sparkles } from 'lucide-react'
import { Brand } from '@/components/brand'
import { GlassBackdrop } from '@/components/layout/glass-backdrop'
import '@/styles/auth.css'

interface Props {
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
}

export function AuthLayout({ title, description, children, footer }: Props) {
  return (
    <GlassBackdrop className="auth-canvas">
      <header className="auth-header" dir="rtl">
        <Link to="/" aria-label="AtlasMind"><Brand /></Link>
        <Link to="/" className="auth-back glass"><ArrowRight size={18} /> بازگشت به خانه</Link>
      </header>
      <main className="auth-main" dir="rtl">
        <section className="auth-intro">
          <div className="auth-emblem glass"><Compass size={68} strokeWidth={1.4} /><Sparkles className="auth-sparkle" /></div>
          <h2 className="gradient-text">مسیر کشف خودت<br />از اینجا شروع می‌شود.</h2>
          <p>استعدادهایت را بشناس و قدم به قدم به بهترین نسخه خودت نزدیک شو.</p>
        </section>
        <section className="auth-panel glass" aria-labelledby="auth-title">
          <div className="auth-heading">
            <h1 id="auth-title">{title}</h1>
            {description && <p>{description}</p>}
          </div>
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
        </section>
      </main>
    </GlassBackdrop>
  )
}
