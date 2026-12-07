import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
// ⚠️ Adjust to the real path/signature in your api-client. Assumed:
//    setAuthTokenProvider(provider: () => string | null | Promise<string | null>): void
import { setAuthTokenProvider } from '@/services/api/api-client'
import { authApi } from './api/auth-api'
import { userFromAccessToken } from './lib/jwt'
import {
  clearSession,
  getValidAccessToken,
  hasRefreshToken,
  peekAccessToken,
  peekRefreshToken,
  refreshSession,
  setSession,
  subscribe,
} from './lib/token-store'
import type { AuthUser, IdentifierType } from './types'

type Status = 'loading' | 'authenticated' | 'anonymous'

interface Credentials {
  identifier: string
  identifierType: IdentifierType
  password: string
}

interface AuthContextValue {
  status: Status
  user: AuthUser | null
  hasRole: (...roles: string[]) => boolean
  login: (c: Credentials) => Promise<AuthUser>
  loginWithOtp: (mobile: string, code: string) => Promise<AuthUser>
  /** Creates the account, then signs in with the same credentials (register returns no tokens). */
  register: (c: Credentials) => Promise<AuthUser>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function TokenProvider({ children }: { children: ReactNode }) {
  const accessToken = useSyncExternalStore(subscribe, peekAccessToken)
  const [bootstrapped, setBootstrapped] = useState(() => !hasRefreshToken())

  // Feed the shared api-client; it gets a fresh token (refreshing silently when needed).
  useEffect(() => {
    setAuthTokenProvider(() => getValidAccessToken())
  }, [])

  // Restore the session after a page reload.
  useEffect(() => {
    if (bootstrapped) return
    refreshSession()
      .catch(() => undefined) // transient failure: stay anonymous, refresh token is kept for retry
      .finally(() => setBootstrapped(true))
  }, [bootstrapped])

  const user = useMemo(() => (accessToken ? userFromAccessToken(accessToken) : null), [accessToken])

  const login = useCallback(async (c: Credentials) => {
    const res = await authApi.login(c)
    setSession(res)
    const u = userFromAccessToken(res.accessToken)
    if (!u) throw new Error('Invalid access token received')
    return u
  }, [])

  const loginWithOtp = useCallback(async (mobile: string, code: string) => {
    const res = await authApi.verifyLoginOtp(mobile, code)
    setSession(res)
    const u = userFromAccessToken(res.accessToken)
    if (!u) throw new Error('Invalid access token received')
    return u
  }, [])

  const register = useCallback(
    async (c: Credentials) => {
      await authApi.register(c)
      return login(c)
    },
    [login],
  )

  const logout = useCallback(async () => {
    const refreshToken = peekRefreshToken()
    clearSession()
    if (refreshToken) await authApi.logout(refreshToken).catch(() => undefined)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      status: !bootstrapped ? 'loading' : user ? 'authenticated' : 'anonymous',
      user,
      hasRole: (...roles) => !!user && roles.some((r) => user.roles.includes(r.replace(/^ROLE_/, ''))),
      login,
      loginWithOtp,
      register,
      logout,
    }),
    [bootstrapped, user, login, loginWithOtp, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <TokenProvider>')
  return ctx
}
