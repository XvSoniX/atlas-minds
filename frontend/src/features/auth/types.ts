export type IdentifierType = 'EMAIL' | 'USERNAME'
export type AccountStatus = 'PENDING_VERIFICATION' | 'ACTIVE' | 'INACTIVE' | 'SUSPENDED'

/** Roles as they appear after stripping the `ROLE_` prefix. */
export type AppRole = 'USER' | 'ADMIN' | 'CLINICIAN' | 'CLINIC_ADMIN' | 'PARENT'

export interface LoginRequest {
  identifier: string
  identifierType: IdentifierType
  password: string
}

export interface LoginResponse {
  id: string
  identifier: string
  identifierType: IdentifierType
  status: AccountStatus
  accessToken: string
  tokenType: 'Bearer'
  expiresAt: string
  expiresIn: number
  refreshToken: string
  refreshExpiresAt: string
}

export type RegisterRequest = LoginRequest

export interface RegisterResponse {
  id: string
  identifier: string
  identifierType: IdentifierType
  status: AccountStatus
}

export interface RefreshResponse {
  accessToken: string
  refreshToken: string
  tokenType: 'Bearer'
  expiresAt: string
  expiresIn: number
  refreshExpiresAt: string
}

export interface AuthUser {
  id: string
  /** Normalized role names without the `ROLE_` prefix. */
  roles: string[]
}
