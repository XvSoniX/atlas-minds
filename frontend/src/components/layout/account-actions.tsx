import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Bell, UserRound } from 'lucide-react'
import { useAuth } from '@/features/auth'
import { request, type Application, type Organization } from '@/features/business/api'

const roles: Record<string, string> = { PARENT: 'والد', SCHOOL_MANAGER: 'مدیر مدرسه', CLINIC_MANAGER: 'مدیر کلینیک', COUNSELOR: 'مشاور' }
const statuses: Record<string, string> = { DRAFT: 'در حال تکمیل', PENDING: 'در انتظار بررسی', CHANGES_REQUESTED: 'نیازمند اصلاح', APPROVED: 'تأیید شده', REJECTED: 'رد شده' }

export function AccountActions() {
  const { status, hasRole } = useAuth()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Application[]>([])
  const [pendingCount, setPendingCount] = useState<number | null>(null)
  const [error, setError] = useState('')
  const admin = hasRole('ADMIN')

  useEffect(() => {
    if (!open || status !== 'authenticated') return
    let active = true
    setError('')
    request<Application[]>('auth/role-applications').then((result) => { if (active) setItems(result) }).catch(() => { if (active) setError('دریافت وضعیت درخواست‌ها ممکن نشد.') })
    if (admin) Promise.all([request<Application[]>('auth/admin/role-applications'), request<Organization[]>('auth/admin/organization-applications')]).then(([applications, organizations]) => { if (active) setPendingCount(applications.length + organizations.length) }).catch(() => { if (active) setError('دریافت درخواست‌های ادمین ممکن نشد.') })
    return () => { active = false }
  }, [open, status, admin])

  return <div className="profile-top-actions account-actions">
    <button className="profile-icon-button" type="button" aria-label="اعلان‌ها و وضعیت درخواست‌ها" aria-expanded={open} onClick={() => setOpen((value) => !value)}><Bell /></button>
    <Link className="profile-mini-avatar" aria-label="پروفایل کاربری" to={status === 'authenticated' ? '/profile' : '/login'}><UserRound /></Link>
    {open && <div className="account-popover" role="region" aria-label="وضعیت درخواست‌ها"><strong>وضعیت درخواست‌ها</strong>{status !== 'authenticated' ? <p>برای دیدن درخواست‌ها وارد حساب شوید.</p> : <>{error && <p role="alert">{error}</p>}{admin && pendingCount !== null && <Link to="/workspace#admin-review" onClick={() => setOpen(false)}>{pendingCount.toLocaleString('fa-IR')} درخواست در انتظار بررسی</Link>}{items.map((item) => <Link key={item.id} to="/workspace" onClick={() => setOpen(false)}>{roles[item.role] || item.role}: {statuses[item.status] || item.status}</Link>)}{!items.length && !error && !admin && <p>درخواستی ثبت نشده است.</p>}<small>این بخش وضعیت درخواست‌ها را نمایش می‌دهد؛ سرویس اعلان مستقل هنوز فعال نیست.</small></>}</div>}
  </div>
}
