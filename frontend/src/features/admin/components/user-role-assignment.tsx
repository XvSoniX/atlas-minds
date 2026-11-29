import { useState, type FormEvent } from 'react'
import { UserCheck, Shield, AlertCircle, CheckCircle2, UserMinus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ApiError } from '@/services/api'
import { adminApi } from '../api/admin.api'
import { useAdminRoles } from '../hooks/use-admin-roles'
import type { AdminRole } from '../types/admin.types'

export function UserRoleAssignment() {
  const { roles } = useAdminRoles()

  const [userId, setUserId] = useState('')
  const [selectedRoleId, setSelectedRoleId] = useState('')
  const [userRoles, setUserRoles] = useState<AdminRole[] | null>(null)
  const [isSearching, setIsSearching] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [statusMessage, setStatusMessage] = useState<{
    type: 'error' | 'success'
    text: string
  } | null>(null)

  const handleFetchUserRoles = async (e: FormEvent) => {
    e.preventDefault()
    setStatusMessage(null)
    const trimmedId = userId.trim()
    if (!trimmedId) return

    setIsSearching(true)
    try {
      const data = await adminApi.getUserRoles(trimmedId)
      setUserRoles(data)
    } catch (err) {
      if (err instanceof ApiError) {
        setStatusMessage({ type: 'error', text: err.message || 'کاربر یافت نشد.' })
      } else {
        setStatusMessage({ type: 'error', text: 'خطا در استعلام نقش‌های کاربر.' })
      }
      setUserRoles(null)
    } finally {
      setIsSearching(false)
    }
  }

  const handleAssign = async () => {
    if (!userId.trim() || !selectedRoleId) return
    setStatusMessage(null)
    setIsSubmitting(true)
    try {
      await adminApi.assignUserRole(userId.trim(), { roleId: selectedRoleId })
      setStatusMessage({ type: 'success', text: 'نقش با موفقیت به کاربر منتسب شد.' })
      // Refresh user roles
      const updated = await adminApi.getUserRoles(userId.trim())
      setUserRoles(updated)
    } catch (err) {
      if (err instanceof ApiError) {
        setStatusMessage({ type: 'error', text: err.message || 'خطا در انتساب نقش.' })
      } else {
        setStatusMessage({ type: 'error', text: 'خطای نامشخص در ثبت انتساب.' })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRevoke = async (roleId: string) => {
    if (!userId.trim()) return
    setStatusMessage(null)
    setIsSubmitting(true)
    try {
      await adminApi.revokeUserRole(userId.trim(), roleId)
      setStatusMessage({ type: 'success', text: 'نقش از کاربر لغو شد.' })
      // Refresh user roles
      const updated = await adminApi.getUserRoles(userId.trim())
      setUserRoles(updated)
    } catch (err) {
      if (err instanceof ApiError) {
        setStatusMessage({ type: 'error', text: err.message || 'خطا در لغو نقش.' })
      } else {
        setStatusMessage({ type: 'error', text: 'خطای نامشخص در لغو نقش.' })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card className="rounded-3xl border-border-subtle bg-card shadow-sm">
      <CardHeader>
        <CardTitle className="text-base font-bold text-foreground">
          انتساب و مدیریت نقش‌های کاربران
        </CardTitle>
        <CardDescription className="text-xs">
          تخصیص نقش‌های مشاور، ادمین و مدیر به شناسه‌های کاربری (UUID)
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {statusMessage && (
          <div
            className={`flex items-center gap-2 rounded-2xl border p-3 text-xs ${
              statusMessage.type === 'error'
                ? 'border-destructive/20 bg-destructive/10 text-destructive'
                : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {statusMessage.type === 'error' ? (
              <AlertCircle className="size-4 shrink-0" />
            ) : (
              <CheckCircle2 className="size-4 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        <form onSubmit={handleFetchUserRoles} className="flex gap-2">
          <Input
            placeholder="شناسه کاربری UUID (مثال: 3fa85f64-5717-4562-b3fc-2c963f66afa6)"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            disabled={isSearching || isSubmitting}
            className="h-10 rounded-xl border-border-subtle bg-surface-subtle font-mono text-xs"
          />
          <Button
            type="submit"
            disabled={!userId.trim() || isSearching}
            className="rounded-xl shrink-0"
          >
            {isSearching ? 'در حال جستجو...' : 'استعلام نقش‌ها'}
          </Button>
        </form>

        {userRoles !== null && (
          <div className="space-y-4 rounded-2xl border border-border-subtle bg-surface-subtle/50 p-4">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>نقش‌های فعلی این کاربر:</span>
              <span className="text-muted-foreground font-mono text-[11px]">
                {userRoles.length} نقش
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {userRoles.length === 0 ? (
                <span className="text-xs text-muted-foreground">
                  این کاربر هیچ نقش انتسابی ندارد.
                </span>
              ) : (
                userRoles.map((r) => (
                  <span
                    key={r.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-card px-2.5 py-1 text-xs font-mono font-medium text-foreground shadow-2xs"
                  >
                    <Shield className="size-3 text-brand" />
                    <span>{r.name}</span>
                    <button
                      type="button"
                      onClick={() => void handleRevoke(r.id)}
                      className="ml-0.5 text-muted-foreground hover:text-destructive cursor-pointer"
                      title="لغو نقش"
                    >
                      <UserMinus className="size-3" />
                    </button>
                  </span>
                ))
              )}
            </div>

            {/* Assign New Role Form */}
            <div className="pt-2 border-t border-border-subtle flex flex-wrap items-center gap-2">
              <select
                value={selectedRoleId}
                onChange={(e) => setSelectedRoleId(e.target.value)}
                className="h-9 rounded-xl border border-border-subtle bg-card px-3 text-xs text-foreground focus:outline-none"
              >
                <option value="">انتخاب نقش جهت افزودن...</option>
                {roles
                  .filter((r) => !userRoles.some((ur) => ur.id === r.id))
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} {r.description ? `(${r.description})` : ''}
                    </option>
                  ))}
              </select>

              <Button
                type="button"
                size="sm"
                disabled={!selectedRoleId || isSubmitting}
                onClick={handleAssign}
                className="rounded-xl shadow-xs"
              >
                <UserCheck className="size-3.5" />
                <span>انتساب نقش به کاربر</span>
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
