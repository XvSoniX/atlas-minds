import { useState, useEffect, useCallback } from 'react'
import { ApiError } from '@/services/api'
import { adminApi } from '../api/admin.api'
import type { AdminRole, CreateRoleRequest, UpdateRoleRequest } from '../types/admin.types'

export function useAdminRoles() {
  const [roles, setRoles] = useState<AdminRole[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const fetchRoles = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const data = await adminApi.getRoles()
      setRoles(data)
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message || 'خطا در دریافت لیست نقش‌ها')
      } else {
        setError('خطای غیرمنتظره در ارتباط با سرویس مدیریت')
      }
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    let isMounted = true
    const load = async () => {
      try {
        const data = await adminApi.getRoles()
        if (isMounted) {
          setRoles(data)
          setError(null)
        }
      } catch (err) {
        if (isMounted) {
          if (err instanceof ApiError) {
            setError(err.message || 'خطا در دریافت لیست نقش‌ها')
          } else {
            setError('خطای غیرمنتظره در دریافت نقش‌ها')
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

  const createRole = async (payload: CreateRoleRequest): Promise<AdminRole> => {
    setIsLoading(true)
    setError(null)
    try {
      const created = await adminApi.createRole(payload)
      setRoles((prev) => [...prev, created])
      return created
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
      }
      throw err
    } finally {
      setIsLoading(false)
    }
  }

  const updateRole = async (roleId: string, payload: UpdateRoleRequest): Promise<AdminRole> => {
    setIsLoading(true)
    setError(null)
    try {
      const updated = await adminApi.updateRole(roleId, payload)
      setRoles((prev) => prev.map((r) => (r.id === roleId ? updated : r)))
      return updated
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
      }
      throw err
    } finally {
      setIsLoading(false)
    }
  }

  const deleteRole = async (roleId: string): Promise<void> => {
    setIsLoading(true)
    setError(null)
    try {
      await adminApi.deleteRole(roleId)
      setRoles((prev) => prev.filter((r) => r.id !== roleId))
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
      }
      throw err
    } finally {
      setIsLoading(false)
    }
  }

  return {
    roles,
    isLoading,
    error,
    createRole,
    updateRole,
    deleteRole,
    refetch: fetchRoles,
  }
}
