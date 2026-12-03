import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './TokenProvider'

export function FullPageSpinner() {
  return (
    <div className="flex min-h-svh items-center justify-center" role="status" aria-label="در حال بارگذاری">
      <div className="size-8 animate-spin rounded-full border-4 border-muted border-t-primary" />
    </div>
  )
}

/** Where to send a user right after sign-in, by their most specific role. */
export function homeForRoles(roles: string[]): string {
  if (roles.includes('ADMIN')) return '/admin'
  if (roles.includes('CLINICIAN') || roles.includes('CLINIC_ADMIN')) return '/clinician'
  return '/assessment'
}

/** Requires a signed-in user; otherwise redirects to /login and remembers where they were going. */
export function ProtectedRoute({ children }: { children?: ReactNode }) {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullPageSpinner />
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location }} />
  return <>{children ?? <Outlet />}</>
}

interface RoleGuardProps {
  /** Allowed if the user has ANY of these (with or without the `ROLE_` prefix). */
  roles: string[]
  children?: ReactNode
  /** Rendered instead of redirecting, e.g. a 403 page. */
  fallback?: ReactNode
}

/** Use inside/under ProtectedRoute. UI-level gate only — services enforce roles server-side. */
export function RoleGuard({ roles, children, fallback }: RoleGuardProps) {
  const { status, hasRole } = useAuth()
  if (status === 'loading') return <FullPageSpinner />
  if (status === 'anonymous') return <Navigate to="/login" replace />
  if (!hasRole(...roles)) return <>{fallback ?? <Navigate to="/forbidden" replace />}</>
  return <>{children ?? <Outlet />}</>
}

/** For /login, /register…: bounce signed-in users to their home. */
export function GuestOnly({ children }: { children?: ReactNode }) {
  const { status, user } = useAuth()
  if (status === 'loading') return <FullPageSpinner />
  if (status === 'authenticated' && user) return <Navigate to={homeForRoles(user.roles)} replace />
  return <>{children ?? <Outlet />}</>
}
