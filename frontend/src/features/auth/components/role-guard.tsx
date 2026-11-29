import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '../hooks/use-auth'
import type { UserRole } from '../types/auth.types'

export interface RoleGuardProps {
  children: ReactNode
  allowedRoles: UserRole[]
  fallback?: ReactNode
  redirectTo?: string
}

/**
 * Access control component restricting render based on JWT roles.
 */
export function RoleGuard({ children, allowedRoles, fallback = null, redirectTo }: RoleGuardProps) {
  const { hasAnyRole, isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return null
  }

  if (!isAuthenticated) {
    return redirectTo ? <Navigate to={redirectTo} replace /> : <>{fallback}</>
  }

  const isAuthorized = hasAnyRole(allowedRoles)

  if (!isAuthorized) {
    return redirectTo ? <Navigate to={redirectTo} replace /> : <>{fallback}</>
  }

  return <>{children}</>
}
