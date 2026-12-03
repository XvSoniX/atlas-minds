import { useEffect, useRef, useState } from 'react'

export type AutosaveStatus = 'idle' | 'saving' | 'saved' | 'error'

interface Options<T> {
  /** Current form value. The hook only saves when its JSON representation changes. */
  payload: T
  save: (payload: T) => Promise<void>
  enabled?: boolean
  delay?: number
}

interface AutosaveState {
  status: AutosaveStatus
  error?: string
  savedAt: Date | null
}

/**
 * Debounced draft autosave — AIDA-06 asks for a 1.1s debounce. The mount render never fires a
 * request, so opening a review does not immediately write the untouched payload back.
 *
 * Callers remount the form (`key={itemId}`) when they switch review targets, which resets this
 * hook along with the form state.
 */
export function useAutosave<T>({
  payload,
  save,
  enabled = true,
  delay = 1100,
}: Options<T>): AutosaveState {
  const [state, setState] = useState<AutosaveState>({ status: 'idle', savedAt: null })

  const payloadRef = useRef(payload)
  const saveRef = useRef(save)
  const firstRunRef = useRef(true)

  useEffect(() => {
    payloadRef.current = payload
    saveRef.current = save
  })

  const serialized = JSON.stringify(payload)

  useEffect(() => {
    if (firstRunRef.current) {
      firstRunRef.current = false
      return
    }
    if (!enabled) return

    const timer = setTimeout(() => {
      setState({ status: 'saving', savedAt: null, error: undefined })
      saveRef
        .current(payloadRef.current)
        .then(() => setState({ status: 'saved', savedAt: new Date(), error: undefined }))
        .catch((error: unknown) =>
          setState({
            status: 'error',
            savedAt: null,
            error: error instanceof Error ? error.message : 'ذخیرهٔ خودکار ناموفق بود.',
          }),
        )
    }, delay)

    return () => clearTimeout(timer)
  }, [serialized, enabled, delay])

  return state
}
