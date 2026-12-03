import { fetchWithSilentRefresh } from '@/features/auth'
import { responseMessage } from '@/services/api/response-message'

export interface ApiErrorInit {
  status: number
  title: string
  errorCode?: string
  errors?: unknown
}

/** RFC 9457 (`application/problem+json`) shaped error raised by the panel API layer. */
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

  get isConflict(): boolean {
    return this.status === 409
  }
}

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  query?: Record<string, string | number | undefined>
  body?: unknown
  signal?: AbortSignal
}

export async function adminRequest<T>(path: string, opts: Options = {}): Promise<T> {
  const qs = new URLSearchParams()
  Object.entries(opts.query ?? {}).forEach(([k, v]) => {
    if (v !== undefined && v !== '') qs.set(k, String(v))
  })
  const url = qs.size ? `${path}?${qs}` : path

  const res = await fetchWithSilentRefresh(url, {
    method: opts.method ?? 'GET',
    signal: opts.signal,
    headers: {
      'Content-Type': 'application/json',
      'Accept-Language': 'fa',
      'X-Correlation-ID': crypto.randomUUID(),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  })

  if (!res.ok) {
    const problem = (await res.clone().json().catch(() => ({}))) as {
      title?: string
      detail?: string
      errorCode?: string
      errors?: unknown
    }
    throw new ApiError({
      status: res.status,
      title: await responseMessage(res),
      errorCode: problem.errorCode,
      errors: problem.errors,
    })
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T)
}
