import { useState, type FormEvent } from 'react'
import { Plus, Trash2, Shield, AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { ApiError } from '@/services/api'
import { useAdminRoles } from '../hooks/use-admin-roles'

export function RoleManagementView() {
  const { roles, isLoading, error, createRole, deleteRole } = useAdminRoles()

  const [roleName, setRoleName] = useState('')
  const [roleDescription, setRoleDescription] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    setActionError(null)
    setSuccessMsg(null)

    const trimmedName = roleName.trim().toUpperCase()
    if (!trimmedName) {
      setActionError('نام نقش الزامی است.')
      return
    }

    const formattedName = trimmedName.startsWith('ROLE_') ? trimmedName : `ROLE_${trimmedName}`

    try {
      await createRole({
        name: formattedName,
        description: roleDescription.trim() || undefined,
      })
      setSuccessMsg(`نقش ${formattedName} با موفقیت افزوده شد.`)
      setRoleName('')
      setRoleDescription('')
      setIsDialogOpen(false)
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError(err.message || 'خطا در ایجاد نقش.')
      } else {
        setActionError('خطای ناشناخته در ارتباط با سرور.')
      }
    }
  }

  const handleDelete = async (roleId: string, name: string) => {
    if (!confirm(`آیا از حذف نقش ${name} اطمینان دارید؟`)) return
    setActionError(null)
    setSuccessMsg(null)

    try {
      await deleteRole(roleId)
      setSuccessMsg(`نقش ${name} با موفقیت حذف گردید.`)
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError(err.message || 'حذف این نقش ممکن نیست (شاید به کاربرانی منتسب باشد).')
      } else {
        setActionError('خطا در حذف نقش.')
      }
    }
  }

  return (
    <Card className="rounded-3xl border-border-subtle bg-card shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base font-bold text-foreground">
            مدیریت نقش‌های سیستمی (RBAC)
          </CardTitle>
          <CardDescription className="text-xs">
            تعریف و ویرایش نقش‌های پلتفرم و اختیارات دسترسی
          </CardDescription>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="rounded-xl shadow-sm shadow-brand/20">
              <Plus className="size-4" />
              <span>نقش جدید</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="rounded-3xl p-6">
            <DialogHeader>
              <DialogTitle>تعریف نقش سیستمی جدید</DialogTitle>
              <DialogDescription>نام نقش باید با پیشوند ROLE_ انگلیسی ثبت شود.</DialogDescription>
            </DialogHeader>

            <form onSubmit={handleCreate} className="space-y-4 py-2">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground" htmlFor="role-name-input">
                  شناسه لاتین نقش
                </label>
                <Input
                  id="role-name-input"
                  placeholder="مثال: ROLE_COACH یا MENTOR"
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  className="rounded-xl border-border-subtle bg-surface-subtle"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground" htmlFor="role-desc-input">
                  توضیحات و حوزه مسئولیت
                </label>
                <Input
                  id="role-desc-input"
                  placeholder="اختیاری: مربی ارزیابی در مدارس"
                  value={roleDescription}
                  onChange={(e) => setRoleDescription(e.target.value)}
                  className="rounded-xl border-border-subtle bg-surface-subtle"
                />
              </div>

              {actionError && (
                <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">
                  {actionError}
                </div>
              )}

              <DialogFooter className="pt-2">
                <DialogClose asChild>
                  <Button type="button" variant="outline" className="rounded-xl">
                    انصراف
                  </Button>
                </DialogClose>
                <Button type="submit" className="rounded-xl">
                  ثبت نقش
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </CardHeader>

      <CardContent className="space-y-4">
        {actionError && (
          <div className="flex items-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {error && <div className="text-xs text-destructive p-2">{error}</div>}

        <div className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle">
          {roles.length === 0 && !isLoading ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              هیچ نقشی تعریف نشده است یا لیست خالی است.
            </div>
          ) : (
            roles.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between p-3.5 hover:bg-surface-subtle/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="flex size-8 items-center justify-center rounded-xl bg-brand-subtle text-brand">
                    <Shield className="size-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-foreground font-mono">{r.name}</p>
                    {r.description ? (
                      <p className="text-[11px] text-muted-foreground">{r.description}</p>
                    ) : (
                      <p className="text-[10px] text-muted-foreground">بدون توضیحات</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-2 py-0.5 text-[10px] text-muted-foreground">
                    <ShieldCheck className="size-3 text-brand" />
                    <span>فعال</span>
                  </span>

                  {r.name !== 'ROLE_ADMIN' && r.name !== 'ROLE_USER' && (
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => void handleDelete(r.id, r.name)}
                      className="text-muted-foreground hover:text-destructive"
                      title="حذف نقش"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  )
}
