import { networkError, parseProblem } from '../lib/errors'
import type {
  LoginRequest,
  LoginResponse,
  RefreshResponse,
  RegisterRequest,
  RegisterResponse,
} from '../types'

/** All calls go through the Gateway. Override with VITE_API_BASE_URL if the SPA is not served behind it. */
const BASE = `${(import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')}/v1/auth`

/**
 * Deliberately a plain fetch (not the shared api-client): these endpoints are public and the
 * api-client's 401 → refresh logic must never recurse into them.
 */
async function post<T>(path: string, body: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${BASE}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept-Language': 'fa',
        'X-Correlation-ID': crypto.randomUUID(),
      },
      body: JSON.stringify(body),
    })
  } catch {
    throw networkError()
  }
  if (!response.ok) throw await parseProblem(response)
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export const authApi = {
  login: (data: LoginRequest) => post<LoginResponse>('/login', data),
  register: (data: RegisterRequest) => post<RegisterResponse>('/register', data),
  requestRegisterOtp: (mobile: string) => post<void>('/register/otp/request', { mobile }),
  verifyRegisterOtp: (mobile: string, code: string) => post<void>('/register/otp/verify', { mobile, code }),
  requestLoginOtp: (mobile: string) => post<void>('/login/otp/request', { mobile }),
  verifyLoginOtp: (mobile: string, code: string) => post<LoginResponse>('/login/otp/verify', { mobile, code }),
  refresh: (refreshToken: string) => post<RefreshResponse>('/refresh', { refreshToken }),
  logout: (refreshToken: string) => post<void>('/logout', { refreshToken }),
  forgotPassword: (email: string) => post<void>('/password/forgot', { email }),
  resetPassword: (token: string, newPassword: string) =>
    post<void>('/password/reset', { token, newPassword }),
  requestOtpReset: (mobile: string) => post<void>('/password/otp/request', { mobile }),
  confirmOtpReset: (mobile: string, code: string, newPassword: string) =>
    post<void>('/password/otp/reset', { mobile, code, newPassword }),
}
