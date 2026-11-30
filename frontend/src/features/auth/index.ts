/**
 * Public barrel export for features/auth.
 * Only entry point allowed from outside this slice per Vertical Slice Architecture rules.
 */

export * from './types/auth.types'
export { authApi } from './api/auth.api'
export { AuthContext } from './context/auth-context'
export type { AuthContextValue } from './context/auth-context'
export { AuthProvider } from './context/auth-provider'
export type { AuthProviderProps } from './context/auth-provider'
export { useAuth } from './hooks/use-auth'
export { useRoles } from './hooks/use-roles'
export { ProtectedRoute } from './components/protected-route'
export type { ProtectedRouteProps } from './components/protected-route'
export { RoleGuard } from './components/role-guard'
export type { RoleGuardProps } from './components/role-guard'
export { LoginForm } from './components/login-form'
export { RegisterForm } from './components/register-form'
export { LoginPage } from './components/login-page'
export { RegisterPage } from './components/register-page'
export { ForgotPasswordPage } from './components/forgot-password-page'
export { ResetPasswordPage } from './components/reset-password-page'
export { decodeJwt, extractUserFromToken, isTokenExpired } from './lib/jwt-utils'
