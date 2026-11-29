import { useEffect, useState, useCallback, useRef, type ReactNode } from 'react'
import { setAuthTokenProvider } from '@/services/api'
import { authApi } from '../api/auth.api'
import { extractUserFromToken, isTokenExpired } from '../lib/jwt-utils'
import type {
  AuthTokens,
  AuthUser,
  LoginRequest,
  RegisterRequest,
  RegisterResponse,
  UserRole,
} from '../types/auth.types'
import { AuthContext, type AuthContextValue } from './auth-context'

const STORAGE_KEYS = {
  TOKENS: 'atlasminds_auth_tokens',
  USER: 'atlasminds_auth_user',
}

function rolesMatch(held: string, required: string): boolean {
  const bare = (value: string) => value.replace(/^ROLE_/, '')
  return held === required || bare(held) === bare(required)
}

export interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [tokens, setTokens] = useState<AuthTokens | null>(() => {
    try {
      if (typeof window === 'undefined') return null
      const stored = localStorage.getItem(STORAGE_KEYS.TOKENS)
      return stored ? (JSON.parse(stored) as AuthTokens) : null
    } catch {
      return null
    }
  })

  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      if (typeof window === 'undefined') return null
      const stored = localStorage.getItem(STORAGE_KEYS.USER)
      return stored ? (JSON.parse(stored) as AuthUser) : null
    } catch {
      return null
    }
  })

  const [isLoading, setIsLoading] = useState<boolean>(true)
  const isRefreshingRef = useRef<boolean>(false)
  const refreshPromiseRef = useRef<Promise<string | null> | null>(null)

  // Internal helper to persist or clear state
  const saveSession = useCallback((newTokens: AuthTokens | null, fallbackIdentifier = '') => {
    setTokens(newTokens)
    if (newTokens) {
      try {
        localStorage.setItem(STORAGE_KEYS.TOKENS, JSON.stringify(newTokens))
        const extractedUser = extractUserFromToken(newTokens.accessToken, fallbackIdentifier)
        setUser(extractedUser)
        if (extractedUser) {
          localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(extractedUser))
        }
      } catch {
        // localStorage quota / privacy mode fallback
      }
    } else {
      try {
        localStorage.removeItem(STORAGE_KEYS.TOKENS)
        localStorage.removeItem(STORAGE_KEYS.USER)
      } catch {
        // ignore
      }
      setUser(null)
    }
  }, [])

  // Silent refresh logic (mutex-protected to prevent duplicate concurrent refresh requests)
  const refreshToken = useCallback(async (): Promise<string | null> => {
    if (!tokens?.refreshToken) {
      saveSession(null)
      return null
    }

    if (isRefreshingRef.current && refreshPromiseRef.current) {
      return refreshPromiseRef.current
    }

    isRefreshingRef.current = true
    const currentRefreshToken = tokens.refreshToken

    const refreshPromise = (async () => {
      try {
        const refreshedTokens = await authApi.refresh({ refreshToken: currentRefreshToken })
        saveSession(refreshedTokens)
        return refreshedTokens.accessToken
      } catch {
        saveSession(null)
        return null
      } finally {
        isRefreshingRef.current = false
        refreshPromiseRef.current = null
      }
    })()

    refreshPromiseRef.current = refreshPromise
    return refreshPromise
  }, [tokens, saveSession])

  // Provide active token to apiClient via TokenProvider contract
  useEffect(() => {
    setAuthTokenProvider(async () => {
      if (!tokens?.accessToken) return null

      // Check if access token is about to expire, trigger silent refresh if needed
      if (isTokenExpired(tokens.accessToken, 45)) {
        return refreshToken()
      }

      return tokens.accessToken
    })

    return () => {
      setAuthTokenProvider(null)
    }
  }, [tokens, refreshToken])

  // Validate or restore session on mount
  useEffect(() => {
    let isMounted = true

    const initSession = async () => {
      if (tokens?.accessToken) {
        if (isTokenExpired(tokens.accessToken, 0)) {
          await refreshToken()
        } else if (!user) {
          const extracted = extractUserFromToken(tokens.accessToken)
          if (isMounted) setUser(extracted)
        }
      }
      if (isMounted) setIsLoading(false)
    }

    void initSession()

    return () => {
      isMounted = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const login = useCallback(
    async (credentials: LoginRequest): Promise<void> => {
      setIsLoading(true)
      try {
        const responseTokens = await authApi.login(credentials)
        saveSession(responseTokens, credentials.identifier)
      } finally {
        setIsLoading(false)
      }
    },
    [saveSession],
  )

  const register = useCallback(async (payload: RegisterRequest): Promise<RegisterResponse> => {
    setIsLoading(true)
    try {
      return await authApi.register(payload)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const logout = useCallback(async (): Promise<void> => {
    setIsLoading(true)
    try {
      if (tokens?.refreshToken) {
        await authApi.logout({ refreshToken: tokens.refreshToken }).catch(() => {})
      }
    } finally {
      saveSession(null)
      setIsLoading(false)
    }
  }, [tokens, saveSession])

  const hasRole = useCallback(
    (role: UserRole): boolean => {
      return Boolean(user?.roles?.some((held) => rolesMatch(held, role)))
    },
    [user],
  )

  const hasAnyRole = useCallback(
    (rolesToCheck: UserRole[]): boolean => {
      if (!user?.roles || user.roles.length === 0) return false
      return rolesToCheck.some((required) => user.roles.some((held) => rolesMatch(held, required)))
    },
    [user],
  )

  const contextValue: AuthContextValue = {
    user,
    tokens,
    isAuthenticated: Boolean(tokens?.accessToken && user),
    isLoading,
    login,
    register,
    logout,
    refreshToken,
    hasRole,
    hasAnyRole,
  }

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
}
