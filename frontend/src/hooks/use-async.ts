import { useCallback, useEffect, useRef, useState } from 'react'

export interface AsyncState<T, E> {
  data: T | null
  error: E | null
  loading: boolean
}

/**
 * Fetch on mount / when `deps` change, with abort-on-unmount and a manual `reload()`.
 * The error type is a parameter so a slice can surface its own problem+json error class.
 */
export function useAsync<T, E = Error>(
  fn: (signal: AbortSignal) => Promise<T>,
  deps: unknown[],
): AsyncState<T, E> & { reload: () => void } {
  const [state, setState] = useState<AsyncState<T, E>>({
    data: null,
    error: null,
    loading: true,
  })
  const [reloadToken, setReloadToken] = useState(0)

  const fnRef = useRef(fn)
  useEffect(() => {
    fnRef.current = fn
  })

  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false

    void (async () => {
      setState((prev) => ({ ...prev, loading: true, error: null }))
      try {
        const data = await fnRef.current(controller.signal)
        if (!cancelled) setState({ data, error: null, loading: false })
      } catch (error) {
        if (!cancelled) setState({ data: null, error: error as E, loading: false })
      }
    })()

    return () => {
      cancelled = true
      controller.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadToken, ...deps])

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  return { ...state, reload }
}
