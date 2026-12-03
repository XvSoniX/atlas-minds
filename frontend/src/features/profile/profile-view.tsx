import { useEffect, useState } from 'react'
import { ChevronLeft, ShieldCheck, UserRound, UsersRound } from 'lucide-react'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { AccountActions } from '@/components/layout/account-actions'
import { GlassBackdrop } from '@/components/layout/glass-backdrop'
import { useAuth } from '@/features/auth'
import { request, type Application, type BusinessRole } from '@/features/business/api'
import '@/styles/profile.css'

const roleNames: Record<BusinessRole, string> = {
  PARENT: 'والد', SCHOOL_MANAGER: 'مدیر مدرسه', CLINIC_MANAGER: 'مدیر کلینیک', COUNSELOR: 'مشاور',
}
const statusNames: Record<string, string> = {
  APPROVED: 'تأییدشده', PENDING: 'در انتظار تأیید', DRAFT: 'پیش‌نویس',
  CHANGES_REQUESTED: 'نیازمند اصلاح', REJECTED: 'ردشده',
}

export function ProfileView() {
  const { user } = useAuth()
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    request<Application[]>('auth/role-applications')
      .then((items) => { if (active) setApplications(items) })
      .catch((cause: Error) => { if (active) setError(cause.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user?.id])

  const primary = applications.find((item) => item.status === 'APPROVED') ?? applications[0]
  const fullName = primary ? `${primary.firstName || ''} ${primary.lastName || ''}`.trim() : ''
  const displayName = fullName || (user?.roles.includes('ADMIN') ? 'مدیر سامانه' : 'کاربر اطلس‌مایند')
  const initials = `${primary?.firstName?.slice(0, 1) ?? ''}${primary?.lastName?.slice(0, 1) ?? ''}` || 'م'

  return <GlassBackdrop className="profile-page" shapes><div className="profile-layout" dir="rtl">
    <AppSidebar /><main className="profile-main" id="profile-content">
      <header className="profile-topbar"><div className="profile-breadcrumb"><span>خانه</span><ChevronLeft /><strong>پروفایل کاربری</strong></div><div className="profile-topbar-tools"><AccountActions /></div></header>
      <section className="profile-heading"><div><span className="eyebrow"><span /> فضای شخصی تو</span><h1>پروفایل کاربری</h1><p>اطلاعات ثبت‌شدهٔ حساب و نقش‌های خود را اینجا ببینید.</p></div></section>
      <section className="profile-hero glass">
        <div className="hero-orb hero-orb-one" /><div className="hero-orb hero-orb-two" />
        <div className="hero-identity"><div className="profile-avatar-wrap"><div className="profile-avatar">{initials}</div></div><div className="hero-copy"><h2>{displayName}</h2><p>عضو جامعه اطلس‌مایند</p><span className="profile-status"><i /> حساب کاربری</span></div></div>
        <div className="hero-summary">
          <div className="summary-item"><span className="summary-icon purple"><UserRound /></span><span><small>نام و نام خانوادگی</small><strong>{fullName || 'ثبت نشده'}</strong></span></div>
          <div className="summary-item"><span className="summary-icon cyan"><UsersRound /></span><span><small>نقش‌های حساب</small><strong>{user?.roles.map((role) => roleNames[role as BusinessRole] ?? (role === 'ADMIN' ? 'مدیر سامانه' : role)).join('، ') || 'ثبت نشده'}</strong></span></div>
          <div className="summary-item"><span className="summary-icon blue"><ShieldCheck /></span><span><small>شماره موبایل ثبت‌شده</small><strong dir="ltr">{primary?.mobile || 'ثبت نشده'}</strong></span></div>
        </div>
      </section>
      <div className="profile-content-grid"><section className="profile-form-card glass" id="account-info">
        <div className="section-title-row"><div className="section-title-icon"><UserRound /></div><div><h2>اطلاعات هویتی و تماس</h2><p>اطلاعات ثبت‌شده برای هر درخواست نقش از حساب شما خوانده می‌شود.</p></div></div>
        {loading && <p role="status">در حال دریافت اطلاعات…</p>}
        {error && <div className="profile-feedback error" role="alert">{error}</div>}
        {!loading && !error && applications.length === 0 && <p className="profile-empty-tip">برای این حساب اطلاعات هویتی یا شمارهٔ موبایل در درخواست نقش ثبت نشده است.</p>}
        {!loading && !error && applications.map((item) => <div className="profile-details" key={item.id}>
          <h3>{roleNames[item.role] ?? item.role} · {statusNames[item.status] ?? item.status}</h3>
          <div className="detail-row"><span className="detail-icon"><UserRound /></span><span className="detail-label">نام و نام خانوادگی</span><strong>{`${item.firstName || ''} ${item.lastName || ''}`.trim() || 'ثبت نشده'}</strong></div>
          <div className="detail-row"><span className="detail-icon"><ShieldCheck /></span><span className="detail-label">کد ملی</span><strong dir="ltr">{item.nationalId || 'ثبت نشده'}</strong></div>
          <div className="detail-row"><span className="detail-icon"><UsersRound /></span><span className="detail-label">شماره موبایل</span><strong dir="ltr">{item.mobile || 'ثبت نشده'}</strong></div>
          <div className="detail-row"><span className="detail-icon"><ShieldCheck /></span><span className="detail-label">تأیید موبایل</span><strong>{item.mobileVerified ? 'تأییدشده' : 'تأییدنشده'}</strong></div>
          {item.organizationName && <div className="detail-row"><span className="detail-icon"><UsersRound /></span><span className="detail-label">مدرسه یا کلینیک</span><strong>{item.organizationName}</strong></div>}
        </div>)}
      </section><aside className="profile-side-column"><section className="profile-age-card glass"><div className="age-card-icon"><ShieldCheck /></div><div><h3>اطلاعات حساب</h3><p>برای اصلاح درخواست نقشِ تأییدنشده به «میز کار من» بروید. اطلاعات نقش تأییدشده از سرور نمایش داده می‌شود.</p></div></section></aside></div>
    </main></div></GlassBackdrop>
}
