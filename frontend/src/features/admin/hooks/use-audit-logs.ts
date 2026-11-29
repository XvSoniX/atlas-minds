import { useState, useEffect, useCallback } from 'react'
import { ApiError } from '@/services/api'
import { adminApi } from '../api/admin.api'
import type { AuditLogEntry } from '../types/admin.types'

export function useAuditLogs() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const fetchLogs = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const data = await adminApi.getAuditLogs()
      setLogs(data)
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message || 'خطا در بارگذاری لاگ‌های حسابرسی')
      } else {
        setError('خطای غیرمنتظره در ارتباط با سرور')
      }
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    let isMounted = true
    const load = async () => {
      try {
        const data = await adminApi.getAuditLogs()
        if (isMounted) {
          setLogs(data)
          setError(null)
        }
      } catch (err) {
        if (isMounted) {
          if (err instanceof ApiError) {
            setError(err.message || 'خطا در بارگذاری لاگ‌های حسابرسی')
          } else {
            setError('خطای غیرمنتظره در بارگذاری لاگ‌ها')
          }
        }
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }
    void load()
    return () => {
      isMounted = false
    }
  }, [])

  return {
    logs,
    isLoading,
    error,
    refetch: fetchLogs,
  }
}
