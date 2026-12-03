import type { AuthUser } from '../types'

interface JwtPayload {
  sub?: string
  exp?: number
  roles?: string[]
}

function decodePayload(token: string): JwtPayload | null {
  try {
    const part = token.split('.')[1]
    if (!part) return null
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=')
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(bytes)) as JwtPayload
  } catch {
    return null
  }
}

export const normalizeRole = (role: string) => role.replace(/^ROLE_/, '').toUpperCase()

/** Reads identity/roles from the access token. UI routing only — the server enforces access. */
export function userFromAccessToken(token: string): AuthUser | null {
  const payload = decodePayload(token)
  if (!payload?.sub) return null
  const roles = Array.isArray(payload.roles) ? payload.roles.map(normalizeRole) : []
  return { id: payload.sub, roles }
}
