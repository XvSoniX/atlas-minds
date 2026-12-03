import { fetchWithSilentRefresh } from '@/features/auth'
import { responseMessage } from '@/services/api/response-message'

export interface ApiErrorInit {
  status: number
  title: string
  errorCode?: string
  errors?: unknown
}

/** RFC 9457 (`application/problem+json`) shaped error raised by the consulting-service API. */
export class ApiError extends Error {
  readonly status: number
  readonly title: string
  readonly errorCode?: string
  readonly errors?: unknown

  constructor({ status, title, errorCode, errors }: ApiErrorInit) {
    super(title)
    this.name = 'ApiError'
    this.status = status
    this.title = title
    this.errorCode = errorCode
    this.errors = errors
  }

  get isForbidden(): boolean {
    return this.status === 403
  }

  get isUnauthorized(): boolean {
    return this.status === 401
  }

  /** Optimistic-concurrency clash: the review was saved elsewhere in the meantime. */
  get isConflict(): boolean {
    return this.status === 409
  }

  get isNotFound(): boolean {
    return this.status === 404
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  query?: Record<string, string | number | undefined>
  body?: unknown
  signal?: AbortSignal
  /** Treat 404/405 as "no content yet" instead of an error. */
  allowMissing?: boolean
}

export async function panelRequest<T>(path: string, opts: RequestOptions = {}): Promise<T | null> {
  const search = new URLSearchParams()
  Object.entries(opts.query ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') search.set(key, String(value))
  })
  const url = search.size ? `${path}?${search}` : path

  const response = await fetchWithSilentRefresh(url, {
    method: opts.method ?? 'GET',
    signal: opts.signal,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'Accept-Language': 'fa',
      'X-Correlation-ID': crypto.randomUUID(),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  })

  if (opts.allowMissing && (response.status === 404 || response.status === 405)) return null

  if (!response.ok) {
    const problem = (await response.clone().json().catch(() => ({}))) as {
      title?: string
      detail?: string
      errorCode?: string
      errors?: unknown
    }
    throw new ApiError({
      status: response.status,
      title: await responseMessage(response),
      errorCode: problem.errorCode,
      errors: problem.errors,
    })
  }

  if (response.status === 204) return null
  return (await response.json().catch(() => null)) as T | null
}
