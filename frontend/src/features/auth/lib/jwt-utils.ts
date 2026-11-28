import type { DecodedJwtPayload, AuthUser, UserRole } from '../types/auth.types'

/**
 * Decodes base64url encoded JWT payload safely in browser/universal environments.
 */
export function decodeJwt(token: string): DecodedJwtPayload | null {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null

    const base64Url = parts[1]
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join(''),
    )

    return JSON.parse(jsonPayload) as DecodedJwtPayload
  } catch {
    return null
  }
}

/**
 * Extracts normalized user identity and roles from a decoded JWT payload.
 */
export function extractUserFromToken(token: string, fallbackIdentifier = ''): AuthUser | null {
  const payload = decodeJwt(token)
  if (!payload || !payload.sub) return null

  const roles = (Array.isArray(payload.roles) ? payload.roles : []) as UserRole[]

  return {
    id: payload.sub,
    identifier: (payload.identifier as string) || fallbackIdentifier || payload.sub,
    roles,
  }
}

/**
 * Checks whether a JWT token is expired (with an optional safety window in seconds).
 */
export function isTokenExpired(token: string, offsetSeconds = 30): boolean {
  const payload = decodeJwt(token)
  if (!payload || !payload.exp) return true

  const currentTime = Math.floor(Date.now() / 1000)
  return payload.exp <= currentTime + offsetSeconds
}
