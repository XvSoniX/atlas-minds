import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { LoadingSpinner } from '@/components/shared'
import { useAuth } from '../hooks/use-auth'

export interface ProtectedRouteProps {
  children: ReactNode
  redirectTo?: string
}

/**
 * Route guard that ensures the user is authenticated.
 * Preserves the attempted URL in navigation state for post-login redirect.
 */
export function ProtectedRoute({ children, redirectTo = '/login' }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6">
        <LoadingSpinner size="lg" label="در حال اعتبارسنجی نشست کاربری..." />
        <span className="text-xs text-muted-foreground">در حال بررسی اعتبار نشست...</span>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />
  }

  return <>{children}</>
}
