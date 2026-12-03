import { useAsync as useAsyncBase } from '@/hooks'
import type { ApiError } from '../api/client'

/** Thin generic binding so admin pages see `ApiError` instead of a bare `Error`. */
export function useAsync<T>(fn: (signal: AbortSignal) => Promise<T>, deps: unknown[]) {
  return useAsyncBase<T, ApiError>(fn, deps)
}
