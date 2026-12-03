import { authApi } from '../api/auth-api'
import { AuthApiError } from './errors'
import type { LoginResponse, RefreshResponse } from '../types'

/**
 * Framework-agnostic session store.
 *  - access token: memory only (never persisted)
 *  - refresh token: localStorage, so the session survives reloads
 * Refresh is single-flight in-tab (queues concurrent callers) and serialized across tabs with the
 * Web Locks API, because the backend rotates refresh tokens and treats reuse of a rotated token as theft.
 */
const REFRESH_KEY = 'nm.auth.refresh'
const LOCK_NAME = 'nm-auth-refresh'
const SKEW_MS = 15_000

let accessToken: string | null = null
let accessExpiresAt = 0
let inflight: Promise<string | null> | null = null
const listeners = new Set<() => void>()

const notify = () => listeners.forEach((l) => l())
export const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

const readRefresh = () => {
  try {
    return localStorage.getItem(REFRESH_KEY)
  } catch {
    return null
  }
}
const writeRefresh = (v: string | null) => {
  try {
    if (v) localStorage.setItem(REFRESH_KEY, v)
    else localStorage.removeItem(REFRESH_KEY)
  } catch {
    /* storage unavailable (private mode) — session lives in memory only */
  }
}

export const hasRefreshToken = () => readRefresh() !== null
export const peekRefreshToken = readRefresh
export const peekAccessToken = () => accessToken

export function setSession(r: LoginResponse | RefreshResponse) {
  accessToken = r.accessToken
  accessExpiresAt = new Date(r.expiresAt).getTime()
  writeRefresh(r.refreshToken)
  notify()
}

export function clearSession() {
  accessToken = null
  accessExpiresAt = 0
  writeRefresh(null)
  notify()
}

async function doRefresh(): Promise<string | null> {
  const run = async () => {
    const refreshToken = readRefresh() // re-read inside the lock: another tab may have rotated it
    if (!refreshToken) {
      clearSession()
      return null
    }
    try {
      const res = await authApi.refresh(refreshToken)
      setSession(res)
      return res.accessToken
    } catch (e) {
      // A definitive rejection ends the session; network/5xx must NOT log the user out mid-exam.
      if (e instanceof AuthApiError && (e.status === 401 || e.status === 400)) {
        clearSession()
        return null
      }
      throw e
    }
  }
  return navigator.locks ? navigator.locks.request(LOCK_NAME, run) : run()
}

/** Forces a refresh; concurrent callers share one request. */
export function refreshSession(): Promise<string | null> {
  inflight ??= doRefresh().finally(() => {
    inflight = null
  })
  return inflight
}

/** Returns a valid access token, refreshing first if it is missing or about to expire. */
export async function getValidAccessToken(): Promise<string | null> {
  if (accessToken && Date.now() < accessExpiresAt - SKEW_MS) return accessToken
  if (!hasRefreshToken()) return null
  return refreshSession()
}

/**
 * Drop-in `fetch` wrapper: attaches the Bearer token and, on a 401, refreshes once and replays.
 * Concurrent 401s are queued behind the same refresh, so the exam session is not interrupted.
 */
export async function fetchWithSilentRefresh(input: RequestInfo | URL, init: RequestInit = {}) {
  const send = (token: string | null) => {
    const headers = new Headers(init.headers)
    if (token) headers.set('Authorization', `Bearer ${token}`)
    return fetch(input, { ...init, headers }).catch((error: unknown) => {
      if (error instanceof TypeError) throw new Error('ارتباط با سرور برقرار نشد؛ اتصال شبکه را بررسی کنید.')
      throw error
    })
  }
  const res = await send(await getValidAccessToken())
  if (res.status !== 401) return res
  const fresh = await refreshSession()
  return fresh ? send(fresh) : res
}

// Keep tabs in sync: logout / login in another tab is reflected here.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== REFRESH_KEY) return
    if (e.newValue === null) {
      accessToken = null
      accessExpiresAt = 0
    }
    notify()
  })
}
