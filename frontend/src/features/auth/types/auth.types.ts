/**
 * Authentication and authorization contracts.
 * Matches backend auth-service RFC specifications and docs/auth-api.md.
 */

export type IdentifierType = 'USERNAME' | 'EMAIL'

export type UserRole =
  | 'ROLE_USER'
  | 'ROLE_ADMIN'
  | 'ROLE_MODERATOR'
  | 'CLINIC_ADMIN'
  | 'CLINICIAN'
  | 'PSYCHOMETRICIAN'
  | 'ANALYST'
  | 'SCHOOL_COUNSELOR'
  | 'PARENT'
  | 'STUDENT'
  | string

export interface RegisterRequest {
  identifier: string
  identifierType: IdentifierType
  password: string
}

export interface RegisterResponse {
  id: string
  identifier: string
  identifierType: IdentifierType
  status: 'ACTIVE' | 'PENDING_VERIFICATION' | 'BLOCKED' | string
}

export interface LoginRequest {
  identifier: string
  identifierType: IdentifierType
  password: string
}

export interface AuthTokens {
  accessToken: string
  tokenType: string
  expiresIn: number
  expiresAt: string
  refreshToken: string
  refreshExpiresAt: string
}

export interface RefreshTokenRequest {
  refreshToken: string
}

export interface LogoutRequest {
  refreshToken: string
}

export interface ForgotPasswordRequest {
  email: string
}

export interface ResetPasswordRequest {
  token: string
  newPassword: string
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
}

export interface DecodedJwtPayload {
  sub: string
  roles?: string[]
  iss?: string
  aud?: string
  exp?: number
  iat?: number
  [key: string]: unknown
}

export interface AuthUser {
  id: string
  identifier: string
  roles: UserRole[]
}

export interface AuthState {
  user: AuthUser | null
  tokens: AuthTokens | null
  isAuthenticated: boolean
  isLoading: boolean
}
