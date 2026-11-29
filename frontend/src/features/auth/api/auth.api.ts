import { apiClient, apiRequest } from '@/services/api'
import type {
  RegisterRequest,
  RegisterResponse,
  LoginRequest,
  AuthTokens,
  RefreshTokenRequest,
  LogoutRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  ChangePasswordRequest,
} from '../types/auth.types'

const AUTH_BASE = '/api/v1/auth'

/**
 * Auth API Service interacting with auth-service endpoints.
 */
export const authApi = {
  /**
   * Register a new user account.
   */
  async register(payload: RegisterRequest): Promise<RegisterResponse> {
    return apiRequest<RegisterResponse>(apiClient, {
      method: 'POST',
      url: `${AUTH_BASE}/register`,
      data: payload,
    })
  },

  /**
   * Login with identifier and password.
   */
  async login(payload: LoginRequest): Promise<AuthTokens> {
    return apiRequest<AuthTokens>(apiClient, {
      method: 'POST',
      url: `${AUTH_BASE}/login`,
      data: payload,
    })
  },

  /**
   * Refresh active session using refreshToken.
   */
  async refresh(payload: RefreshTokenRequest): Promise<AuthTokens> {
    return apiRequest<AuthTokens>(apiClient, {
      method: 'POST',
      url: `${AUTH_BASE}/refresh`,
      data: payload,
    })
  },

  /**
   * Invalidate refresh token on backend.
   */
  async logout(payload: LogoutRequest): Promise<void> {
    return apiRequest<void>(apiClient, {
      method: 'POST',
      url: `${AUTH_BASE}/logout`,
      data: payload,
    })
  },

  /**
   * Revoke all active sessions for current user.
   */
  async logoutAll(): Promise<void> {
    return apiRequest<void>(apiClient, {
      method: 'POST',
      url: `${AUTH_BASE}/logout-all`,
    })
  },

  /**
   * Fetch current user roles from token identity.
   */
  async getMyRoles(): Promise<string[]> {
    return apiRequest<string[]>(apiClient, {
      method: 'GET',
      url: `${AUTH_BASE}/roles/me`,
    })
  },

  /**
   * Request password reset instructions.
   */
  async forgotPassword(payload: ForgotPasswordRequest): Promise<void> {
    return apiRequest<void>(apiClient, {
      method: 'POST',
      url: `${AUTH_BASE}/password/forgot`,
      data: payload,
    })
  },

  /**
   * Reset password using verification token.
   */
  async resetPassword(payload: ResetPasswordRequest): Promise<void> {
    return apiRequest<void>(apiClient, {
      method: 'POST',
      url: `${AUTH_BASE}/password/reset`,
      data: payload,
    })
  },

  /**
   * Change password for logged in user.
   */
  async changePassword(payload: ChangePasswordRequest): Promise<void> {
    return apiRequest<void>(apiClient, {
      method: 'POST',
      url: `${AUTH_BASE}/password/change`,
      data: payload,
    })
  },
}
