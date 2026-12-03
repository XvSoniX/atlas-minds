import type { ReactNode } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { Brand } from '@/components/brand'
import { GlassBackdrop } from '@/components/layout/glass-backdrop'
import { ROUTE_PATHS } from '@/config'
import '@/styles/app-shell.css'

export interface AppShellNavItem {
  label: string
  to: string
  /** Match the path exactly (use for index-like links). */
  end?: boolean
}

export interface AppShellProps {
  /** Role-aware navigation, already filtered by the caller. */
  nav?: AppShellNavItem[]
  /** Right-hand slot of the top bar (user menu, login button, ...). */
  actions?: ReactNode
  /** Page content. Defaults to the matched child route via <Outlet />. */
  children?: ReactNode
}

/**
 * Layout for every signed-in page: glass top bar with the brand, role-based menu
 * and an actions slot, then the page content with comfortable breathing room.
 */
export function AppShell({ nav = [], actions, children }: AppShellProps) {
  return (
    <GlassBackdrop className="app-shell" shapes>
      <header className="app-shell-bar glass">
        <Link to={ROUTE_PATHS.HOME} className="app-shell-brand" aria-label="AtlasMind">
          <Brand logoClassName="app-shell-logo" textClassName="app-shell-brand-text" />
        </Link>

        {nav.length > 0 && (
          <nav className="app-shell-nav" aria-label="منوی اصلی">
            {nav.map(({ label, to, end }) => (
              <NavLink key={to} to={to} end={end}>
                {label}
              </NavLink>
            ))}
          </nav>
        )}

        <div className="app-shell-actions">{actions}</div>
      </header>

      <main className="app-shell-main" data-slot="app-shell-main">
        {children ?? <Outlet />}
      </main>
    </GlassBackdrop>
  )
}
