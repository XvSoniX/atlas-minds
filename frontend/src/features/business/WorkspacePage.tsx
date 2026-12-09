import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { AccountActions } from '@/components/layout/account-actions'
import { GlassBackdrop } from '@/components/layout/glass-backdrop'
import { useAuth } from '@/features/auth'
import { refreshSession } from '@/features/auth/lib/token-store'
import { ageAtTehranDate, isoToJalali, jalaliToIso, latinDigits } from '@/lib/jalali-date'
import { JalaliDateField, currentJalaliYear } from './JalaliDateField'
import { request, upload, type Application, type BusinessRole, type Organization, type Payment, type Session, type Student, type StudentDeletionRequest, type Transfer } from './api'
import { normalizedStudent, validNationalId } from './student-contract'
import '@/styles/profile.css'
import './workspace.css'

const roleNames: Record<BusinessRole, string> = { PARENT: 'والد', SCHOOL_MANAGER: 'مدیر مدرسه', CLINIC_MANAGER: 'مدیر کلینیک', COUNSELOR: 'مشاور' }
const statusNames: Record<string, string> = { DRAFT: 'در حال تکمیل', PENDING: 'در انتظار بررسی', CHANGES_REQUESTED: 'نیازمند اصلاح', APPROVED: 'تأیید شده', REJECTED: 'رد شده', PARENT_REQUESTED: 'در انتظار مدیر مدرسه فعلی', PARENT_APPROVAL_PENDING: 'در انتظار تأیید والد', DESTINATION_PENDING: 'در انتظار مدرسه مقصد', COMPLETED: 'تکمیل شده', PARENT_REJECTED: 'رد شده توسط والد', SOURCE_REJECTED: 'رد شده توسط مدرسه مبدأ', DESTINATION_REJECTED: 'رد شده توسط مدرسه مقصد', PAID: 'پرداخت شده', FAILED: 'ناموفق', STARTED: 'شروع شده', IN_PROGRESS: 'در حال انجام', NOT_STARTED: 'شروع نشده' }
const label = (value: string) => statusNames[value] || value
const emptyRole = { firstName: '', lastName: '', nationalId: '', mobile: '', organizationName: '' }
const emptyOrg = { name: '', centerType: '', licenseNumber: '', licenseIssuer: '', licenseExpiresOn: '', address: '', telephone: '' }

function Card({ title, children }: { title: string; children: ReactNode }) {
  return <section className="business-card glass"><h2>{title}</h2>{children}</section>
}
function Field({ label: text, value, onChange, placeholder, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: string }) {
  return <label className="business-field"><span>{text}</span><input type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /></label>
}
function Action({ children, onClick, disabled = false }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return <button className="business-button" type="button" disabled={disabled} onClick={onClick}>{children}</button>
}

export default function WorkspacePage() {
  const { user, hasRole } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const selectedInitialRole = useRef(false)
  const [applications, setApplications] = useState<Application[]>([])
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [children, setChildren] = useState<Student[]>([])
  const [role, setRole] = useState<BusinessRole>('PARENT')
  const [draft, setDraft] = useState(emptyRole)
  const [otp, setOtp] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [clinics, setClinics] = useState<{ id: string; name: string }[]>([])
  const [selectedClinic, setSelectedClinic] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [registeredMobile, setRegisteredMobile] = useState('')
  const current = applications.find((item) => item.role === role)
  const effectiveMobile = registeredMobile || draft.mobile
  const roleDraftChanged = current && (draft.firstName.trim() !== (current.firstName || '') || draft.lastName.trim() !== (current.lastName || '') || latinDigits(draft.nationalId).trim() !== (current.nationalId || '') || latinDigits(effectiveMobile).trim() !== (current.mobile || '') || draft.organizationName.trim() !== (current.organizationName || ''))
  const isAdmin = hasRole('ADMIN')
  const approvedParent = !isAdmin && hasRole('PARENT')
  const approvedManager = !isAdmin && hasRole('SCHOOL_MANAGER', 'CLINIC_MANAGER')

  const load = useCallback(async () => {
    if (!isAdmin) {
      const [apps, mob] = await Promise.all([
        request<Application[]>('auth/role-applications'),
        request<{ mobile: string | null }>('auth/role-applications/registered-mobile').catch(() => ({ mobile: null })),
      ])
      setApplications(apps)
      if (mob?.mobile) setRegisteredMobile(mob.mobile)
    }
    if (approvedManager) setOrganizations(await request<Organization[]>('auth/organization-applications'))
    if (approvedParent) setChildren(await request<Student[]>('auth/children'))
  }, [approvedManager, approvedParent, isAdmin])
  useEffect(() => { load().catch((reason: Error) => setError(reason.message)).finally(() => setLoading(false)) }, [load])
  useEffect(() => { if (role === 'COUNSELOR') request<typeof clinics>('auth/available-clinics').then(setClinics).catch((reason: Error) => setError(reason.message)) }, [role])
  useEffect(() => {
    if (!loading && !selectedInitialRole.current) {
      selectedInitialRole.current = true
      const relevant = applications.find((item) => item.status === 'PENDING' || item.status === 'CHANGES_REQUESTED') || applications[0]
      if (relevant) setRole(relevant.role)
    }
  }, [loading, applications])
  useEffect(() => {
    if (!loading && location.hash) requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }, [loading, location.hash])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 5000)
    return () => window.clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    setDraft(current ? { firstName: current.firstName || '', lastName: current.lastName || '', nationalId: current.nationalId || '', mobile: current.mobile || '', organizationName: current.organizationName || '' } : emptyRole)
    setFile(null); setOtp('')
  }, [current?.id, role])

  const run = async (operation: () => Promise<unknown>, message = 'عملیات با موفقیت انجام شد.') => {
    setBusy(true); setError(''); setNotice('')
    try {
      await operation()
      setNotice(message)
      try { await load() } catch { setError('عملیات ثبت شد، اما دریافت اطلاعات تازه ناموفق بود. صفحه را دوباره بارگذاری کنید.') }
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'خطایی رخ داد.') }
    finally { setBusy(false) }
  }
  const saveRole = (event: FormEvent) => { event.preventDefault(); void run(async () => { await request(`auth/role-applications/${role}`, 'PUT', { ...draft, mobile: latinDigits(registeredMobile || draft.mobile), nationalId: latinDigits(draft.nationalId) }) }, 'پیش‌نویس ذخیره شد.') }
  const refreshRoles = () => void run(async () => { if (!await refreshSession()) throw new Error('نشست کاربری منقضی شده است؛ دوباره وارد شوید.') }, 'وضعیت نقش‌ها به‌روزرسانی شد.')

  return <GlassBackdrop className="profile-page" shapes><div className="profile-layout" dir="rtl"><AppSidebar /><main className="profile-main business-main">
    <header className="profile-topbar"><Link to="/" className="profile-breadcrumb">خانه</Link><AccountActions /></header><section className="profile-heading"><div><span className="eyebrow"><span /> فضای شخصی شما</span><h1>میز کار من</h1><p>درخواست‌ها و فعالیت‌های خود را از اینجا مدیریت کنید.</p></div><Link className="business-link" to="/">بازگشت به خانه</Link></section>
    {(busy || error || notice) && <div className={`business-toast ${error ? 'is-error' : ''}`} role={error ? 'alert' : 'status'} aria-live="polite">{busy && <span className="business-spinner" aria-hidden="true" />}<span>{busy ? 'در حال انجام عملیات…' : error || notice}</span>{!busy && <button type="button" aria-label="بستن پیام" onClick={() => { setError(''); setNotice('') }}>×</button>}</div>}
    {loading ? <Card title="در حال دریافت اطلاعات">لطفاً کمی صبر کنید…</Card> : <>
      {!isAdmin && <Card title="نقش‌ها و احراز هویت"><p>برای هر نقش درخواست جداگانه ثبت کنید. نقش والد پس از تکمیل اطلاعات و تأیید شماره موبایل فعال می‌شود؛ سایر نقش‌ها نیاز به بررسی دارند.</p>
        <div className="business-tags">{applications.map((item) => <button type="button" key={item.id} className={role === item.role ? 'selected' : ''} onClick={() => setRole(item.role)}>{roleNames[item.role]}: {label(item.status)}</button>)}{!applications.length && <span>هنوز درخواستی ثبت نشده است.</span>}</div>
        <label className="business-field"><span>نقش درخواستی</span><select value={role} onChange={(event) => setRole(event.target.value as BusinessRole)}>{Object.entries(roleNames).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
        {current?.status === 'APPROVED' || current?.status === 'PENDING' ? <p className="business-note">{current.status === 'PENDING' ? role === 'COUNSELOR' ? 'درخواست شما ثبت شده است؛ لطفاً تا بررسی مدیر کلینیک صبر کنید.' : 'اطلاعات شما ثبت شده است؛ لطفاً تا بررسی درخواست صبر کنید.' : 'این نقش تأیید شده است.'}</p> : <form className="business-form" onSubmit={saveRole}>
          <div className="business-grid"><Field label="نام" value={draft.firstName} onChange={(firstName) => setDraft({ ...draft, firstName })} /><Field label="نام خانوادگی" value={draft.lastName} onChange={(lastName) => setDraft({ ...draft, lastName })} /><Field label="کد ملی" value={draft.nationalId} onChange={(nationalId) => setDraft({ ...draft, nationalId })} />{!registeredMobile && <Field label="شماره موبایل" value={draft.mobile} onChange={(mobile) => setDraft({ ...draft, mobile })} />}{(role === 'SCHOOL_MANAGER' || role === 'CLINIC_MANAGER') && <Field label="نام مدرسه یا کلینیک" value={draft.organizationName} onChange={(organizationName) => setDraft({ ...draft, organizationName })} />}</div>
          {registeredMobile && <p className="business-note">شماره موبایل ثبت‌شده حساب: <span dir="ltr">{registeredMobile}</span></p>}
          {current?.reviewNote && <p className="business-note">نظر بررسی‌کننده: {current.reviewNote}</p>}
          <button className="business-button" disabled={busy}>ذخیره پیش‌نویس</button>
        </form>}
        {current && !['APPROVED', 'PENDING'].includes(current.status) && <div className="business-actions"><p className="business-step">۱. شماره موبایل {current.mobileVerified ? 'تأیید شده است ✓' : 'را تأیید کنید'}</p>
          {!current.mobileVerified && <><Action disabled={busy} onClick={() => void run(() => { if (latinDigits(effectiveMobile) !== current.mobile) throw new Error('ابتدا تغییر شماره موبایل را با دکمه ذخیره پیش‌نویس ثبت کنید.'); if (!/^09[0-9]{9}$/.test(current.mobile || '')) throw new Error('شماره موبایل باید ۱۱ رقم باشد و با ۰۹ شروع شود؛ آن را اصلاح و پیش‌نویس را ذخیره کنید.'); return request(`auth/role-applications/${current.id}/otp`, 'POST') }, 'کد تأیید ارسال شد.')}>دریافت کد تأیید</Action>
          <Field label="کد تأیید" value={otp} onChange={setOtp} /><Action disabled={busy || !otp} onClick={() => void run(() => request(`auth/role-applications/${current.id}/otp/verify`, 'POST', { code: latinDigits(otp) }), 'شماره موبایل تأیید شد.')}>تأیید شماره</Action></>}
          {(role === 'SCHOOL_MANAGER' || role === 'CLINIC_MANAGER') && <><p className="business-step">۲. مدرک سمت را ثبت کنید {current.hasDocument && '✓'}</p><label className="business-field"><span>مدرک سمت (تصویر یا PDF)</span><input type="file" accept="image/png,image/jpeg,application/pdf" onChange={(event) => setFile(event.target.files?.[0] || null)} /></label><Action disabled={busy || !file} onClick={() => file && void run(() => upload(`auth/role-applications/${current.id}/document`, file), 'مدرک ثبت شد.')}>ثبت مدرک</Action></>}
          {role === 'COUNSELOR' && <label className="business-field"><span>کلینیک موردنظر</span><select value={selectedClinic} onChange={(event) => setSelectedClinic(event.target.value)}><option value="">کلینیک تأییدشده را انتخاب کنید</option>{clinics.map((clinic) => <option key={clinic.id} value={clinic.id}>{clinic.name}</option>)}</select></label>}
          <p className="business-step">{role === 'SCHOOL_MANAGER' || role === 'CLINIC_MANAGER' ? '۳' : '۲'}. پس از تکمیل اطلاعات، درخواست را ارسال کنید.</p>{roleDraftChanged && <p className="business-note">برای ارسال، ابتدا تغییرات اطلاعات را ذخیره کنید.</p>}<Action disabled={busy || !current.mobileVerified || (role === 'COUNSELOR' && !selectedClinic) || ((role === 'SCHOOL_MANAGER' || role === 'CLINIC_MANAGER') && !current.hasDocument)} onClick={() => void run(async () => { if (roleDraftChanged) throw new Error('ابتدا تغییرات اطلاعات را با دکمه ذخیره پیش‌نویس ثبت کنید.'); if (role === 'COUNSELOR') await request(`auth/role-applications/${current.id}/clinic-request`, 'POST', { clinicId: selectedClinic }); else await request(`auth/role-applications/${current.id}/submit`, 'POST'); if (role === 'PARENT' && !await refreshSession()) throw new Error('نقش والد فعال شد؛ برای مشاهده دسترسی دوباره وارد شوید.') }, role === 'PARENT' ? 'نقش والد فعال شد.' : role === 'COUNSELOR' ? 'درخواست برای مدیر کلینیک ارسال شد.' : 'درخواست ارسال شد.')}>{role === 'PARENT' ? 'فعال‌سازی نقش والد' : 'ارسال درخواست برای بررسی'}</Action>
        </div>}
        <Action disabled={busy} onClick={refreshRoles}>به‌روزرسانی نقش‌ها</Action>
      </Card>}
      {hasRole('ADMIN') && <div id="admin-review" className="business-section"><AdminPanel busy={busy} run={run} /></div>}
      {approvedParent && <div id="children" className="business-section"><ParentPanel children={children} busy={busy} run={run} navigate={navigate} /></div>}
      {approvedManager && <div id="organizations" className="business-section"><OrganizationPanel organizations={organizations} hasRole={hasRole} busy={busy} run={run} /></div>}
      {!isAdmin && hasRole('COUNSELOR', 'CLINIC_MANAGER') && <div id="clinical-reports" className="business-section"><ClinicalPanel /></div>}
      {!user && <p>برای ادامه وارد حساب شوید.</p>}
    </>}
  </main></div></GlassBackdrop>
}

type Run = (operation: () => Promise<unknown>, message?: string) => Promise<void>
function ClinicalPanel() {
  const [groups, setGroups] = useState<{ school_id: string | null; school_name: string | null; reports: { session_id: string; student_id: string; completed_at: string }[] }[]>([])
  const [error, setError] = useState('')
  useEffect(() => { request<typeof groups>('assessments/clinical/reports/grouped').then(setGroups).catch((reason: Error) => setError(reason.message)) }, [])
  return <Card title="میز کار تخصصی"><Link className="business-link" to="/clinician">ورود به پنل مشاور و بررسی سؤال‌ها</Link><h3>کارنامه‌های ارسالی خانواده‌ها به تفکیک مدرسه</h3>{error && <div className="profile-feedback error" role="alert">{error}</div>}{!error && !groups.length && <p>هنوز کارنامه‌ای به کلینیک شما ارسال نشده است.</p>}{groups.map((group) => <div key={group.school_id || group.school_name || 'unknown'}><h3>{group.school_name || 'مدرسه ثبت نشده'}</h3>{group.reports.map((report) => <div className="business-entry" key={report.session_id}><span>شناسه دانش‌آموز: {report.student_id} · {new Date(report.completed_at).toLocaleDateString('fa-IR')}</span><Link className="business-link" to={`/assessment/report?session=${encodeURIComponent(report.session_id)}&clinical=1`}>مشاهده کارنامه</Link></div>)}</div>)}</Card>
}
function ParentPanel({ children, busy, run, navigate }: { children: Student[]; busy: boolean; run: Run; navigate: ReturnType<typeof useNavigate> }) {
  const [childMode, setChildMode] = useState<'INDEPENDENT' | 'SCHOOL'>('INDEPENDENT')
  const [form, setForm] = useState({ firstName: '', lastName: '', nationalId: '', birthDateJalali: '' })
  const [schools, setSchools] = useState<{ id: string; name: string }[]>([])
  const [transfers, setTransfers] = useState<Transfer[]>([])
  const [mobiles, setMobiles] = useState<{ id: string; status: string; oldMobile: string; newMobile: string }[]>([])
  const [destination, setDestination] = useState('')
  const [selected, setSelected] = useState('')
  const [discount, setDiscount] = useState('')
  const [payments, setPayments] = useState<Payment[]>([])
  const [sessions, setSessions] = useState<Session[]>([])
  const [price, setPrice] = useState<number | null>(null)
  const [panelError, setPanelError] = useState('')
  const reload = useCallback(async () => {
    const [schoolList, transferList, mobileList] = await Promise.all([request<typeof schools>('auth/schools'), request<Transfer[]>('auth/children/transfers'), request<typeof mobiles>('auth/children/mobile-changes')])
    setSchools(schoolList); setTransfers(transferList); setMobiles(mobileList)
  }, [])
  useEffect(() => { reload().catch((error: Error) => setPanelError(error.message)); request<{ amount: number }>('assessments/payments/price').then((result) => setPrice(result.amount)).catch((error: Error) => setPanelError(error.message)) }, [reload])
  const loadChild = useCallback(async (id: string) => {
    const [paymentList, sessionList] = await Promise.all([request<Payment[]>(`assessments/payments/children/${id}`), request<Session[]>(`assessments/children/${id}`)])
    setPayments(paymentList); setSessions(sessionList)
  }, [])
  useEffect(() => { if (selected) loadChild(selected).catch((error: Error) => setPanelError(error.message)); else { setPayments([]); setSessions([]) } }, [selected, loadChild])
  const childRun = (op: () => Promise<unknown>, message?: string) => void run(async () => {
    setPanelError('')
    await op()
    const updates = await Promise.allSettled([reload(), ...(selected ? [loadChild(selected)] : [])])
    if (updates.some((result) => result.status === 'rejected')) setPanelError('عملیات ثبت شد، اما به‌روزرسانی اطلاعات ناموفق بود؛ قبل از تکرار، صفحه را دوباره بارگذاری کنید.')
  }, message)
  const selectedChild = children.find((child) => child.id === selected)
  return <><Card title="فرزندان من">{panelError && <div className="profile-feedback error">{panelError}</div>}
    <div className="business-entry">
      <Action disabled={busy || childMode === 'INDEPENDENT'} onClick={() => setChildMode('INDEPENDENT')}>ثبت مستقیم فرزند (بدون مدرسه)</Action>
      <Action disabled={busy || childMode === 'SCHOOL'} onClick={() => setChildMode('SCHOOL')}>اتصال به فرزند ثبت‌شده در مدرسه</Action>
    </div>
    <p>{childMode === 'INDEPENDENT' ? 'می‌توانید بدون نیاز به ثبت‌نام قبلی مدرسه، مشخصات کامل فرزند خود (۸ تا ۱۸ سال) را ثبت و آزمون را آغاز کنید.' : 'اگر مدرسه قبلاً فرزند شما را ثبت کرده است، مشخصات او باید با اطلاعات مدرسه و شماره تأییدشده شما یکسان باشد.'}</p>
    <form className="business-form" onSubmit={(event) => { event.preventDefault(); childRun(async () => { const iso = jalaliToIso(form.birthDateJalali); const age = iso ? ageAtTehranDate(iso) : null; if (age === null || age < 8 || age > 18) throw new Error('تاریخ تولد شمسی معتبر وارد کنید؛ سن فرزند باید بین ۸ تا ۱۸ سال باشد.'); const nationalId = latinDigits(form.nationalId).trim(); if (!validNationalId(nationalId)) throw new Error('کد ملی فرزند معتبر نیست.'); const payload = { firstName: form.firstName.trim(), lastName: form.lastName.trim(), nationalId, birthDateJalali: latinDigits(form.birthDateJalali).replace(/-/g, '/') }; if (childMode === 'INDEPENDENT') { await request('auth/children/register', 'POST', payload) } else { try { await request('auth/children', 'POST', payload) } catch (reason) { if (reason instanceof Error && /not found|پیدا نشد/i.test(reason.message)) throw new Error('فرزند با این مشخصات در مدرسه پیدا نشد. می‌توانید از گزینه «ثبت مستقیم فرزند (بدون مدرسه)» استفاده کنید.'); throw reason } } setForm({ firstName: '', lastName: '', nationalId: '', birthDateJalali: '' }) }, childMode === 'INDEPENDENT' ? 'فرزند با موفقیت ثبت و به حساب شما متصل شد.' : 'فرزند به حساب شما متصل شد.') }}><div className="business-grid">
      <Field label="نام فرزند" value={form.firstName} onChange={(firstName) => setForm({ ...form, firstName })} /><Field label="نام خانوادگی" value={form.lastName} onChange={(lastName) => setForm({ ...form, lastName })} /><Field label="کد ملی فرزند" value={form.nationalId} onChange={(nationalId) => setForm({ ...form, nationalId })} /><JalaliDateField label="تاریخ تولد شمسی" value={form.birthDateJalali} onChange={(birthDateJalali) => setForm({ ...form, birthDateJalali })} minYear={currentJalaliYear() - 19} maxYear={currentJalaliYear() - 7} />
    </div><button className="business-button" disabled={busy}>{childMode === 'INDEPENDENT' ? 'ثبت و افزودن فرزند' : 'اتصال به فرزند'}</button></form>
    <div className="business-list">{children.map((child) => <button className={`business-row ${selected === child.id ? 'selected' : ''}`} key={child.id} onClick={() => setSelected(child.id)}><strong>{child.firstName} {child.lastName}</strong><span>{child.schoolName || 'مستقل / آزاد'} · {child.birthDateJalali || 'تاریخ ثبت نشده'}{!child.active && ' · غیرفعال'}</span></button>)}</div>
    {selected && <><h3>آزمون و پرداخت</h3><p>قیمت آزمون: {price === null ? 'نامشخص' : `${price.toLocaleString('fa-IR')} ریال`}</p><Field label="کد تخفیف (اختیاری)" value={discount} onChange={setDiscount} /><Action disabled={busy || !selectedChild?.active} onClick={() => childRun(() => request('assessments/payments', 'POST', { student_id: selected, ...(discount.trim() ? { discount_code: discount.trim() } : {}) }), 'درخواست پرداخت ثبت شد.')}>ایجاد پرداخت آزمون</Action>
      {payments.map((payment) => <div className="business-entry" key={payment.id}><span>{label(payment.status)} · {payment.amount.toLocaleString('fa-IR')} ریال</span>{payment.status === 'PENDING' && <><Action disabled={busy} onClick={() => childRun(() => request(`assessments/payments/${payment.id}/mock-result`, 'POST', { success: true }), 'پرداخت آزمایشی موفق ثبت شد.')}>پرداخت آزمایشی موفق</Action><Action disabled={busy} onClick={() => childRun(() => request(`assessments/payments/${payment.id}/mock-result`, 'POST', { success: false }), 'پرداخت آزمایشی ناموفق ثبت شد.')}>پرداخت آزمایشی ناموفق</Action></>}{payment.status === 'PAID' && <Action disabled={busy} onClick={() => childRun(async () => { const session = await request<{ session_id: string }>('assessments/start', 'POST', { student_id: selected, payment_id: payment.id }); navigate(`/assessment?session=${encodeURIComponent(session.session_id)}`) })}>شروع آزمون</Action>}</div>)}
      <h3>آزمون‌ها و کارنامه‌ها</h3>{sessions.map((session) => <div className="business-entry" key={session.session_id}><span>{label(session.status)} · {session.school_name || 'مستقل / آزاد'}</span>{session.status === 'COMPLETED' ? <Link className="business-link" to={`/assessment/report?session=${encodeURIComponent(session.session_id)}`}>مشاهده کارنامه</Link> : session.status === 'IN_PROGRESS' && <Link className="business-link" to={`/assessment?session=${encodeURIComponent(session.session_id)}`}>ادامه آزمون</Link>}</div>)}
      {selectedChild?.schoolId && <><h3>درخواست انتقال مدرسه</h3><label className="business-field"><span>مدرسه مقصد</span><select value={destination} onChange={(event) => setDestination(event.target.value)}><option value="">انتخاب مدرسه</option>{schools.map((school) => <option value={school.id} key={school.id}>{school.name}</option>)}</select></label><Action disabled={busy || !destination} onClick={() => childRun(() => request(`auth/children/${selected}/transfers`, 'POST', { destinationSchoolId: destination }), 'درخواست انتقال ثبت شد.')}>ثبت درخواست انتقال</Action></>}
    </>}
  </Card><Card title="درخواست‌های من">{transfers.map((item) => <div className="business-entry" key={item.id}><span>{item.studentFirstName} {item.studentLastName}: {item.sourceSchoolName} ← {item.destinationSchoolName} · {label(item.status)}</span>{item.status === 'PARENT_APPROVAL_PENDING' && <><Action disabled={busy} onClick={() => childRun(() => request(`auth/children/transfers/${item.id}/decision`, 'POST', { approve: true }))}>تأیید</Action><Action disabled={busy} onClick={() => { const note = window.prompt('دلیل رد درخواست را وارد کنید'); if (note?.trim()) childRun(() => request(`auth/children/transfers/${item.id}/decision`, 'POST', { approve: false, note })) }}>رد</Action></>}</div>)}
    {mobiles.filter((item) => item.status === 'PENDING').map((item) => <div className="business-entry" key={item.id}><span>درخواست تغییر شماره {item.oldMobile} به {item.newMobile}</span><Action disabled={busy} onClick={() => childRun(() => request(`auth/children/mobile-changes/${item.id}/decision`, 'POST', { approve: true }))}>تأیید</Action><Action disabled={busy} onClick={() => childRun(() => request(`auth/children/mobile-changes/${item.id}/decision`, 'POST', { approve: false }))}>رد</Action></div>)}
    {!transfers.length && !mobiles.length && <p>درخواستی وجود ندارد.</p>}
  </Card></>
}

function OrganizationPanel({ organizations, hasRole, busy, run }: { organizations: Organization[]; hasRole: (...roles: string[]) => boolean; busy: boolean; run: Run }) {
  const [kind, setKind] = useState<'SCHOOL' | 'CLINIC'>(hasRole('SCHOOL_MANAGER') ? 'SCHOOL' : 'CLINIC')
  const [draft, setDraft] = useState(emptyOrg)
  const [selected, setSelected] = useState('')
  const [doc, setDoc] = useState<File | null>(null)
  const [students, setStudents] = useState<Student[]>([])
  const [deletionRequests, setDeletionRequests] = useState<StudentDeletionRequest[]>([])
  const [transfers, setTransfers] = useState<Transfer[]>([])
  const [counselors, setCounselors] = useState<{ id: string; firstName: string; lastName: string; mobile: string; status: string }[]>([])
  const [student, setStudent] = useState({ firstName: '', lastName: '', nationalId: '', parentMobileOne: '', parentMobileTwo: '' })
  const [counselor, setCounselor] = useState({ firstName: '', lastName: '', mobile: '' })
  const [counselorId, setCounselorId] = useState('')
  const [studentId, setStudentId] = useState('')
  const [destination, setDestination] = useState('')
  const [status, setStatus] = useState<Record<string, string>>({})
  const [destinations, setDestinations] = useState<{ id: string; name: string }[]>([])
  const [oldMobile, setOldMobile] = useState('')
  const [newMobile, setNewMobile] = useState('')
  const [panelError, setPanelError] = useState('')
  const org = organizations.find((item) => item.id === selected)
  const loadOrganization = useCallback(async () => {
    if (!org || org.status !== 'APPROVED') return
    if (org.kind === 'SCHOOL') {
      const [list, requests, schools, deletions] = await Promise.all([request<Student[]>(`auth/schools/${org.id}/students`), request<Transfer[]>(`auth/schools/${org.id}/transfers`), request<typeof destinations>(`auth/schools/${org.id}/destinations`), request<StudentDeletionRequest[]>(`auth/schools/${org.id}/student-deletion-requests`)])
      setStudents(list); setTransfers(requests); setDestinations(schools); setDeletionRequests(deletions)
      try { const states = await request<{ student_id: string; status: string }[]>(`assessments/school-status?school_id=${org.id}`); setStatus(Object.fromEntries(states.map((item) => [item.student_id, item.status]))); setPanelError('') }
      catch (reason) { setStatus({}); setPanelError(reason instanceof Error ? reason.message : 'دریافت وضعیت آزمون ممکن نشد.') }
    } else setCounselors(await request<typeof counselors>(`auth/clinics/${org.id}/counselors`))
  }, [org?.id, org?.kind, org?.status])
  useEffect(() => { loadOrganization().catch((error: Error) => setPanelError(error.message)) }, [loadOrganization])
  const orgRun = (operation: () => Promise<unknown>, message?: string) => void run(async () => { await operation(); await loadOrganization() }, message)
  const editOrg = (item: Organization) => { setSelected(item.id); setKind(item.kind); setDraft({ name: item.name, centerType: item.centerType || '', licenseNumber: item.licenseNumber || '', licenseIssuer: item.licenseIssuer || '', licenseExpiresOn: item.licenseExpiresOn || '', address: item.address || '', telephone: item.telephone || '' }) }
  const orgInput = { ...draft, licenseExpiresOn: draft.licenseExpiresOn || null }
  return <><Card title="مدرسه‌ها و کلینیک‌های من"><p>تأیید سازمان جدا از تأیید هویت مدیر است.</p><div className="business-list">{organizations.map((item) => <button className={`business-row ${selected === item.id ? 'selected' : ''}`} key={item.id} onClick={() => editOrg(item)}><strong>{item.name}</strong><span>{item.kind === 'SCHOOL' ? 'مدرسه' : 'کلینیک'} · {label(item.status)}</span></button>)}</div>
    <div className="business-actions"><Action onClick={() => { setSelected(''); setDraft(emptyOrg) }}>ثبت سازمان جدید</Action><label className="business-field"><span>نوع سازمان</span><select value={kind} onChange={(event) => setKind(event.target.value as 'SCHOOL' | 'CLINIC')} disabled={!!selected}>{hasRole('SCHOOL_MANAGER') && <option value="SCHOOL">مدرسه</option>}{hasRole('CLINIC_MANAGER') && <option value="CLINIC">کلینیک</option>}</select></label></div>
    {(!org || !['APPROVED', 'PENDING'].includes(org.status)) && <form className="business-form" onSubmit={(event) => { event.preventDefault(); orgRun(async () => { const saved = await request<Organization>(selected ? `auth/organization-applications/${selected}` : `auth/organization-applications/${kind}`, selected ? 'PUT' : 'POST', orgInput); setSelected(saved.id) }, 'اطلاعات سازمان ذخیره شد.') }}><div className="business-grid">
      <Field label="نام رسمی" value={draft.name} onChange={(name) => setDraft({ ...draft, name })} /><Field label="نشانی" value={draft.address} onChange={(address) => setDraft({ ...draft, address })} /><Field label="تلفن ثابت" value={draft.telephone} onChange={(telephone) => setDraft({ ...draft, telephone })} />
      {kind === 'CLINIC' && <><Field label="نوع مرکز" value={draft.centerType} onChange={(centerType) => setDraft({ ...draft, centerType })} /><Field label="شماره مجوز" value={draft.licenseNumber} onChange={(licenseNumber) => setDraft({ ...draft, licenseNumber })} /><Field label="مرجع صادرکننده" value={draft.licenseIssuer} onChange={(licenseIssuer) => setDraft({ ...draft, licenseIssuer })} /><Field label="تاریخ اعتبار مجوز" type="date" value={draft.licenseExpiresOn} onChange={(licenseExpiresOn) => setDraft({ ...draft, licenseExpiresOn })} /></>}
    </div><button className="business-button" disabled={busy}>ذخیره پیش‌نویس</button></form>}
    {org && !['APPROVED', 'PENDING'].includes(org.status) && <div className="business-actions"><label className="business-field"><span>مدرک سازمان</span><input type="file" accept="image/png,image/jpeg,application/pdf" onChange={(event) => setDoc(event.target.files?.[0] || null)} /></label><Action disabled={!doc || busy} onClick={() => doc && orgRun(() => upload(`auth/organization-applications/${org.id}/document`, doc))}>ثبت مدرک</Action><Action disabled={busy} onClick={() => orgRun(() => request(`auth/organization-applications/${org.id}/submit`, 'POST'), 'درخواست سازمان ارسال شد.')}>ارسال برای بررسی</Action>{org.reviewNote && <p>{org.reviewNote}</p>}</div>}
  </Card>
  {org?.status === 'APPROVED' && org.kind === 'SCHOOL' && <Card title={`مدیریت مدرسه ${org.name}`}>{panelError && <div className="profile-feedback error">{panelError}</div>}<form className="business-form" onSubmit={(event) => { event.preventDefault(); orgRun(() => request(`auth/schools/${org.id}/students${studentId ? `/${studentId}` : ''}`, studentId ? 'PUT' : 'POST', normalizedStudent(student)), 'اطلاعات دانش‌آموز ثبت شد.') }}><p>شماره والد باید همان شماره تأییدشده در حساب والد باشد.</p><div className="business-grid"><Field label="نام دانش‌آموز" value={student.firstName} onChange={(firstName) => setStudent({ ...student, firstName })} /><Field label="نام خانوادگی" value={student.lastName} onChange={(lastName) => setStudent({ ...student, lastName })} /><Field label="کد ملی" value={student.nationalId} onChange={(nationalId) => setStudent({ ...student, nationalId })} /><Field label="موبایل والد اول" value={student.parentMobileOne} onChange={(parentMobileOne) => setStudent({ ...student, parentMobileOne })} /><Field label="موبایل والد دوم" value={student.parentMobileTwo} onChange={(parentMobileTwo) => setStudent({ ...student, parentMobileTwo })} /></div><button className="business-button" disabled={busy}>{studentId ? 'ذخیره ویرایش' : 'ثبت دانش‌آموز'}</button></form>
    <div className="business-list">{students.map((item) => <div className="business-entry" key={item.id}><span>{item.firstName} {item.lastName} · {item.nationalId} · {status[item.id] ? label(status[item.id]) : 'وضعیت آزمون نامشخص'}</span><Action disabled={busy} onClick={() => { if (window.confirm('دانش‌آموز از فهرست فعال خارج شود؟')) orgRun(() => request(`auth/schools/${org.id}/students/${item.id}`, 'DELETE')) }}>غیرفعال‌سازی</Action><Action disabled={busy} onClick={() => { void run(async () => { const details = await request<typeof student>(`auth/schools/${org.id}/students/${item.id}`); setStudentId(item.id); setStudent({ ...details, parentMobileTwo: details.parentMobileTwo || '' }); setDestination('') }, 'دانش‌آموز انتخاب شد.') }}>انتخاب برای ویرایش یا انتقال</Action></div>)}</div>
    {studentId && <><Action disabled={busy || deletionRequests.some((item) => item.studentId === studentId && item.status === 'PENDING')} onClick={() => { const reason = window.prompt('دلیل درخواست حذف دانش‌آموز را بنویسید'); if (reason?.trim()) orgRun(() => request(`auth/schools/${org.id}/students/${studentId}/deletion-requests`, 'POST', { reason: reason.trim() }), 'درخواست حذف برای ادمین ثبت شد.') }}>درخواست حذف دانش‌آموز</Action><p>برای تغییر شماره والد از بخش زیر استفاده کنید؛ ویرایش مشخصات، شماره‌ها را تغییر نمی‌دهد.</p><div className="business-grid"><Field label="شماره فعلی والد (برای افزودن والد دوم خالی بگذارید)" value={oldMobile} onChange={setOldMobile} /><Field label="شماره جدید والد" value={newMobile} onChange={setNewMobile} /></div><Action disabled={busy || !newMobile} onClick={() => orgRun(() => request(`auth/schools/${org.id}/students/${studentId}/mobile-changes`, 'POST', { oldMobile: oldMobile || null, newMobile }), 'درخواست تغییر شماره ثبت شد؛ در صورت نیاز، منتظر تأیید والد بمانید.')}>ثبت تغییر شماره والد</Action><label className="business-field"><span>مدرسه مقصد برای انتقال</span><select value={destination} onChange={(event) => setDestination(event.target.value)}><option value="">انتخاب مدرسه</option>{destinations.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}</select></label><Action disabled={busy || !destination} onClick={() => orgRun(() => request(`auth/schools/${org.id}/students/${studentId}/transfers`, 'POST', { destinationSchoolId: destination }), 'درخواست انتقال برای تأیید والد ثبت شد.')}>ارسال درخواست انتقال</Action><Action onClick={() => { setStudentId(''); setStudent({ firstName: '', lastName: '', nationalId: '', parentMobileOne: '', parentMobileTwo: '' }) }}>انصراف از انتخاب</Action></>}
    <h3>درخواست‌های حذف</h3>{deletionRequests.map((item) => <div className="business-entry" key={item.id}><span>{item.studentName} · {item.reason} · {item.status === 'PENDING' ? 'در انتظار بررسی' : item.status === 'APPROVED' ? 'تأییدشده' : 'ردشده'}{item.reviewNote && ` · ${item.reviewNote}`}</span></div>)}
    <h3>درخواست‌های انتقال</h3>{transfers.map((item) => <div className="business-entry" key={item.id}><span>{item.studentFirstName} {item.studentLastName} · {item.sourceSchoolName} ← {item.destinationSchoolName} · {label(item.status)}</span>{((item.status === 'PARENT_REQUESTED' && item.sourceSchoolId === org.id) || (item.status === 'DESTINATION_PENDING' && item.destinationSchoolId === org.id)) && <><Action disabled={busy} onClick={() => orgRun(() => request(`auth/school-transfers/${item.id}/decision`, 'POST', { approve: true }))}>تأیید</Action><Action disabled={busy} onClick={() => { const note = window.prompt('دلیل رد درخواست'); if (note?.trim()) orgRun(() => request(`auth/school-transfers/${item.id}/decision`, 'POST', { approve: false, note })) }}>رد</Action></>}</div>)}
  </Card>}
  {org?.status === 'APPROVED' && org.kind === 'CLINIC' && <Card title={`مشاوران ${org.name}`}>{panelError && <div className="profile-feedback error">{panelError}</div>}<form className="business-form" onSubmit={(event) => { event.preventDefault(); orgRun(() => request(`auth/clinics/${org.id}/counselors${counselorId ? `/${counselorId}` : ''}`, counselorId ? 'PUT' : 'POST', counselor), 'مشاور ثبت شد.') }}><div className="business-grid"><Field label="نام" value={counselor.firstName} onChange={(firstName) => setCounselor({ ...counselor, firstName })} /><Field label="نام خانوادگی" value={counselor.lastName} onChange={(lastName) => setCounselor({ ...counselor, lastName })} /><Field label="موبایل" value={counselor.mobile} onChange={(mobile) => setCounselor({ ...counselor, mobile })} /></div><button className="business-button" disabled={busy}>{counselorId ? 'ویرایش مشاور' : 'معرفی مشاور'}</button></form>{counselors.map((item) => <div className="business-entry" key={item.id}><span>{item.firstName} {item.lastName} · {item.mobile} · {item.status === 'COUNSELOR_REQUESTED' ? 'درخواست همکاری در انتظار بررسی' : label(item.status)}</span>{item.status === 'COUNSELOR_REQUESTED' ? <><Action disabled={busy} onClick={() => orgRun(() => request(`auth/clinics/${org.id}/counselors/${item.id}/decision`, 'POST', { approve: true }), 'همکاری مشاور تأیید شد.')}>تأیید همکاری</Action><Action disabled={busy} onClick={() => { const note = window.prompt('دلیل رد درخواست را وارد کنید'); if (note?.trim()) orgRun(() => request(`auth/clinics/${org.id}/counselors/${item.id}/decision`, 'POST', { approve: false, note }), 'درخواست رد شد.') }}>رد درخواست</Action></> : <><Action onClick={() => { setCounselorId(item.id); setCounselor({ firstName: item.firstName, lastName: item.lastName, mobile: item.mobile }) }}>ویرایش</Action><Action disabled={busy} onClick={() => { if (window.confirm('همکاری این مشاور قطع شود؟')) orgRun(() => request(`auth/clinics/${org.id}/counselors/${item.id}`, 'DELETE')) }}>قطع همکاری</Action></>}</div>)}<Action onClick={() => { setCounselorId(''); setCounselor({ firstName: '', lastName: '', mobile: '' }) }}>معرفی مشاور دیگر</Action></Card>}
  </>
}

type DiscountScope = 'SCHOOL' | 'INDIVIDUAL' | 'GLOBAL'
interface DiscountRow {
  id: string
  code: string
  title?: string | null
  scope: DiscountScope
  school_id?: string | null
  target_national_id?: string | null
  target_mobile?: string | null
  max_uses?: number | null
  used_count?: number
  percent: number
  expires_at: string
  active: boolean
}

interface AdminStudentRow {
  id: string
  schoolId: string | null
  schoolName: string | null
  firstName: string
  lastName: string
  nationalId: string
  parentMobileOne: string
  parentMobileTwo: string | null
  active: boolean
}

export function AdminPanel({ busy, run }: { busy: boolean; run: Run }) {
  const [applications, setApplications] = useState<Application[]>([])
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [students, setStudents] = useState<AdminStudentRow[]>([])
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'OTHER'>('ALL')
  const [orgFilter, setOrgFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'OTHER'>('ALL')
  const [editingRole, setEditingRole] = useState<{ id: string; firstName: string; lastName: string; nationalId: string; mobile: string; organizationName: string } | null>(null)
  const [editingOrg, setEditingOrg] = useState<{ id: string; name: string; centerType: string; licenseNumber: string; licenseIssuer: string; licenseExpiresOn: string; address: string; telephone: string } | null>(null)
  const [editingStudent, setEditingStudent] = useState<{ id: string; firstName: string; lastName: string; nationalId: string; parentMobileOne: string; parentMobileTwo: string } | null>(null)
  const [price, setPrice] = useState('')
  const emptyDiscount = { code: '', title: '', scope: 'SCHOOL' as DiscountScope, school_id: '', target_national_id: '', target_mobile: '', max_uses: '', percent: '', expires_jalali: '', expires_time: '23:59', active: true }
  const [discount, setDiscount] = useState(emptyDiscount)
  const [editingDiscountId, setEditingDiscountId] = useState<string | null>(null)
  const [discounts, setDiscounts] = useState<DiscountRow[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => {
    const [roles, orgs, studs] = await Promise.allSettled([
      request<Application[]>('auth/admin/role-applications/all'),
      request<Organization[]>('auth/admin/organization-applications/all'),
      request<AdminStudentRow[]>('auth/admin/students'),
    ])
    if (roles.status === 'fulfilled') setApplications(roles.value)
    if (orgs.status === 'fulfilled') setOrganizations(orgs.value)
    if (studs.status === 'fulfilled') setStudents(studs.value)
    if (roles.status === 'rejected' || orgs.status === 'rejected' || studs.status === 'rejected') throw new Error('دریافت بخشی از اطلاعات مدیریت ناموفق بود؛ صفحه را دوباره بارگذاری کنید.')
  }, [])
  useEffect(() => { load().catch((reason: Error) => setError(reason.message)).finally(() => setLoading(false)) }, [load])
  const loadDiscounts = useCallback(async () => { setDiscounts(await request<typeof discounts>('assessments/payments/admin/discounts')) }, [])
  useEffect(() => { loadDiscounts().catch((reason: Error) => setError(reason.message)) }, [loadDiscounts])
  useEffect(() => { request<{ amount: number }>('assessments/payments/admin/price').then((result) => setPrice(String(result.amount))).catch((reason: Error) => setError(reason.message)) }, [])
  const adminRun = (operation: () => Promise<unknown>, message?: string) => void run(async () => { await operation(); try { await load(); await loadDiscounts() } catch { setError('عملیات ثبت شد، اما دریافت اطلاعات تازه ناموفق بود؛ صفحه را دوباره بارگذاری کنید.') } }, message)
  const review = (path: string, decision: string) => {
    const note = decision === 'APPROVED' ? '' : window.prompt('دلیل یا توضیح بررسی را وارد کنید')
    if (note === null || (decision !== 'APPROVED' && !note.trim())) return
    adminRun(() => request(path, 'POST', { decision, note }))
  }
  const showDocument = (path: string) => adminRun(async () => {
    const { fetchWithSilentRefresh } = await import('@/features/auth')
    const response = await fetchWithSilentRefresh(`/api/v1/${path}`)
    if (!response.ok) throw new Error('دریافت مدرک ممکن نشد.')
    const url = URL.createObjectURL(await response.blob())
    const link = document.createElement('a'); link.href = url; link.target = '_blank'; link.rel = 'noopener'; link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 60000)
  })
  const matchesFilter = (status: string, f: 'ALL' | 'PENDING' | 'APPROVED' | 'OTHER') =>
    f === 'ALL' ? true : f === 'PENDING' ? status === 'PENDING' : f === 'APPROVED' ? status === 'APPROVED' : (status !== 'PENDING' && status !== 'APPROVED')
  const visibleRoles = applications.filter((item) => matchesFilter(item.status, roleFilter))
  const visibleOrgs = organizations.filter((item) => matchesFilter(item.status, orgFilter))
  return <><Card title="مدیریت افراد و نقش‌ها (مشاوران، مدیران، والدین)">
      {error && <div className="profile-feedback error" role="alert">{error}</div>}
      <div className="business-tags">
        <button type="button" className={roleFilter === 'ALL' ? 'selected' : ''} onClick={() => setRoleFilter('ALL')}>همه ({applications.length})</button>
        <button type="button" className={roleFilter === 'PENDING' ? 'selected' : ''} onClick={() => setRoleFilter('PENDING')}>در انتظار ({applications.filter((i) => i.status === 'PENDING').length})</button>
        <button type="button" className={roleFilter === 'APPROVED' ? 'selected' : ''} onClick={() => setRoleFilter('APPROVED')}>تأیید شده ({applications.filter((i) => i.status === 'APPROVED').length})</button>
        <button type="button" className={roleFilter === 'OTHER' ? 'selected' : ''} onClick={() => setRoleFilter('OTHER')}>سایر ({applications.filter((i) => i.status !== 'PENDING' && i.status !== 'APPROVED').length})</button>
      </div>
      {loading && <p>در حال دریافت فهرست افراد…</p>}
      {!loading && !visibleRoles.length && <p>موردی در این فیلتر ثبت نشده است.</p>}
      {editingRole && <form className="business-form" onSubmit={(e) => { e.preventDefault(); adminRun(async () => { await request(`auth/admin/role-applications/${editingRole.id}`, 'PUT', editingRole); setEditingRole(null) }, 'مشخصات فرد ویرایش شد.') }}><div className="business-grid">
        <Field label="نام" value={editingRole.firstName} onChange={(firstName) => setEditingRole({ ...editingRole, firstName })} />
        <Field label="نام خانوادگی" value={editingRole.lastName} onChange={(lastName) => setEditingRole({ ...editingRole, lastName })} />
        <Field label="کد ملی" value={editingRole.nationalId} onChange={(nationalId) => setEditingRole({ ...editingRole, nationalId })} />
        <Field label="موبایل" value={editingRole.mobile} onChange={(mobile) => setEditingRole({ ...editingRole, mobile })} />
        <Field label="نام مرکز/سازمان" value={editingRole.organizationName} onChange={(organizationName) => setEditingRole({ ...editingRole, organizationName })} />
      </div><div className="business-entry"><button className="business-button" disabled={busy}>ذخیره ویرایش فرد</button><Action disabled={busy} onClick={() => setEditingRole(null)}>انصراف</Action></div></form>}
      {(['PARENT', 'COUNSELOR', 'SCHOOL_MANAGER', 'CLINIC_MANAGER'] as BusinessRole[]).map((r) => {
        const group = visibleRoles.filter((item) => item.role === r)
        if (!group.length) return null
        return <details open key={r} className="business-list"><summary className="business-row" style={{ cursor: 'pointer', fontWeight: 700 }}><span>{roleNames[r]} ({group.length.toLocaleString('fa-IR')})</span></summary>{group.map((item) => <div className="business-entry" key={item.id}>
          <span>{item.firstName || '—'} {item.lastName || ''} · {roleNames[item.role]} · <strong>{label(item.status)}</strong> · {item.nationalId || 'بدون کد ملی'} · {item.mobile || 'بدون موبایل'}{item.organizationName && ` · ${item.organizationName}`}{item.reviewNote && ` · توضیح: ${item.reviewNote}`}</span>
          {item.hasDocument && <Action disabled={busy} onClick={() => showDocument(`auth/admin/role-applications/${item.id}/document`)}>مشاهده مدرک</Action>}
          {item.status !== 'APPROVED' && <Action disabled={busy} onClick={() => review(`auth/admin/role-applications/${item.id}/review`, 'APPROVED')}>تأیید</Action>}
          <Action disabled={busy} onClick={() => review(`auth/admin/role-applications/${item.id}/review`, 'CHANGES_REQUESTED')}>نیازمند اصلاح</Action>
          {item.status !== 'REJECTED' && <Action disabled={busy} onClick={() => review(`auth/admin/role-applications/${item.id}/review`, 'REJECTED')}>رد</Action>}
          <Action disabled={busy} onClick={() => setEditingRole({ id: item.id, firstName: item.firstName || '', lastName: item.lastName || '', nationalId: item.nationalId || '', mobile: item.mobile || '', organizationName: item.organizationName || '' })}>ویرایش</Action>
          <Action disabled={busy} onClick={() => { if (window.confirm('این پرونده و نقش مرتبط به صورت کامل حذف شود؟')) adminRun(() => request(`auth/admin/role-applications/${item.id}`, 'DELETE'), 'حذف شد.') }}>حذف</Action>
        </div>)}</details>
      })}
    </Card>
    <Card title="مدیریت مراکز (مدارس و کلینیک‌ها)">
      <div className="business-tags">
        <button type="button" className={orgFilter === 'ALL' ? 'selected' : ''} onClick={() => setOrgFilter('ALL')}>همه ({organizations.length})</button>
        <button type="button" className={orgFilter === 'PENDING' ? 'selected' : ''} onClick={() => setOrgFilter('PENDING')}>در انتظار ({organizations.filter((i) => i.status === 'PENDING').length})</button>
        <button type="button" className={orgFilter === 'APPROVED' ? 'selected' : ''} onClick={() => setOrgFilter('APPROVED')}>تأیید شده ({organizations.filter((i) => i.status === 'APPROVED').length})</button>
        <button type="button" className={orgFilter === 'OTHER' ? 'selected' : ''} onClick={() => setOrgFilter('OTHER')}>سایر ({organizations.filter((i) => i.status !== 'PENDING' && i.status !== 'APPROVED').length})</button>
      </div>
      {!loading && !visibleOrgs.length && <p>مرکزی در این فیلتر ثبت نشده است.</p>}
      {editingOrg && <form className="business-form" onSubmit={(e) => { e.preventDefault(); adminRun(async () => { await request(`auth/admin/organization-applications/${editingOrg.id}`, 'PUT', { ...editingOrg, licenseExpiresOn: editingOrg.licenseExpiresOn || null }); setEditingOrg(null) }, 'مشخصات مرکز ویرایش شد.') }}><div className="business-grid">
        <Field label="نام مرکز" value={editingOrg.name} onChange={(name) => setEditingOrg({ ...editingOrg, name })} />
        <Field label="نوع مرکز" value={editingOrg.centerType} onChange={(centerType) => setEditingOrg({ ...editingOrg, centerType })} />
        <Field label="شماره مجوز" value={editingOrg.licenseNumber} onChange={(licenseNumber) => setEditingOrg({ ...editingOrg, licenseNumber })} />
        <Field label="مرجع صادرکننده" value={editingOrg.licenseIssuer} onChange={(licenseIssuer) => setEditingOrg({ ...editingOrg, licenseIssuer })} />
        <Field label="تاریخ اعتبار مجوز" type="date" value={editingOrg.licenseExpiresOn} onChange={(licenseExpiresOn) => setEditingOrg({ ...editingOrg, licenseExpiresOn })} />
        <Field label="نشانی" value={editingOrg.address} onChange={(address) => setEditingOrg({ ...editingOrg, address })} />
        <Field label="تلفن" value={editingOrg.telephone} onChange={(telephone) => setEditingOrg({ ...editingOrg, telephone })} />
      </div><div className="business-entry"><button className="business-button" disabled={busy}>ذخیره ویرایش مرکز</button><Action disabled={busy} onClick={() => setEditingOrg(null)}>انصراف</Action></div></form>}
      {(['SCHOOL', 'CLINIC'] as const).map((kind) => {
        const group = visibleOrgs.filter((item) => item.kind === kind)
        if (!group.length) return null
        return <details open key={kind} className="business-list"><summary className="business-row" style={{ cursor: 'pointer', fontWeight: 700 }}><span>{kind === 'SCHOOL' ? 'مدارس' : 'کلینیک‌ها'} ({group.length.toLocaleString('fa-IR')})</span></summary>{group.map((item) => <div className="business-entry" key={item.id}>
          <span>{item.name || '—'} · {item.kind === 'SCHOOL' ? 'مدرسه' : 'کلینیک'} · <strong>{label(item.status)}</strong>{item.centerType && ` · ${item.centerType}`}{item.licenseNumber && ` · مجوز: ${item.licenseNumber}`}{item.licenseIssuer && ` · مرجع: ${item.licenseIssuer}`}{item.licenseExpiresOn && ` · اعتبار: ${item.licenseExpiresOn}`}{item.address && ` · ${item.address}`}{item.telephone && ` · ${item.telephone}`}{item.reviewNote && ` · توضیح: ${item.reviewNote}`}</span>
          {item.hasDocument && <Action disabled={busy} onClick={() => showDocument(`auth/admin/organization-applications/${item.id}/document`)}>مشاهده مدرک</Action>}
          {item.status !== 'APPROVED' && <Action disabled={busy} onClick={() => review(`auth/admin/organization-applications/${item.id}/review`, 'APPROVED')}>تأیید</Action>}
          <Action disabled={busy} onClick={() => review(`auth/admin/organization-applications/${item.id}/review`, 'CHANGES_REQUESTED')}>نیازمند اصلاح</Action>
          {item.status !== 'REJECTED' && <Action disabled={busy} onClick={() => review(`auth/admin/organization-applications/${item.id}/review`, 'REJECTED')}>رد</Action>}
          <Action disabled={busy} onClick={() => setEditingOrg({ id: item.id, name: item.name || '', centerType: item.centerType || '', licenseNumber: item.licenseNumber || '', licenseIssuer: item.licenseIssuer || '', licenseExpiresOn: item.licenseExpiresOn || '', address: item.address || '', telephone: item.telephone || '' })}>ویرایش</Action>
          <Action disabled={busy} onClick={() => { if (window.confirm('این مرکز به صورت کامل حذف شود؟')) adminRun(() => request(`auth/admin/organization-applications/${item.id}`, 'DELETE'), 'مرکز حذف شد.') }}>حذف</Action>
        </div>)}</details>
      })}
    </Card>
    <Card title="مدیریت دانش‌آموزان">
      {!loading && !students.length && <p>دانش‌آموزی ثبت نشده است.</p>}
      {editingStudent && <form className="business-form" onSubmit={(e) => { e.preventDefault(); adminRun(async () => { await request(`auth/admin/students/${editingStudent.id}`, 'PUT', { firstName: editingStudent.firstName, lastName: editingStudent.lastName, nationalId: latinDigits(editingStudent.nationalId), parentMobileOne: latinDigits(editingStudent.parentMobileOne), parentMobileTwo: editingStudent.parentMobileTwo.trim() ? latinDigits(editingStudent.parentMobileTwo) : null }); setEditingStudent(null) }, 'مشخصات دانش‌آموز ویرایش شد.') }}><div className="business-grid">
        <Field label="نام" value={editingStudent.firstName} onChange={(firstName) => setEditingStudent({ ...editingStudent, firstName })} />
        <Field label="نام خانوادگی" value={editingStudent.lastName} onChange={(lastName) => setEditingStudent({ ...editingStudent, lastName })} />
        <Field label="کد ملی" value={editingStudent.nationalId} onChange={(nationalId) => setEditingStudent({ ...editingStudent, nationalId })} />
        <Field label="موبایل والد اول" value={editingStudent.parentMobileOne} onChange={(parentMobileOne) => setEditingStudent({ ...editingStudent, parentMobileOne })} />
        <Field label="موبایل والد دوم (اختیاری)" value={editingStudent.parentMobileTwo} onChange={(parentMobileTwo) => setEditingStudent({ ...editingStudent, parentMobileTwo })} />
      </div><div className="business-entry"><button className="business-button" disabled={busy}>ذخیره ویرایش دانش‌آموز</button><Action disabled={busy} onClick={() => setEditingStudent(null)}>انصراف</Action></div></form>}
      {[
        { key: 'INDEPENDENT', title: 'دانش‌آموزان مستقل / آزاد', items: students.filter((s) => !s.schoolId) },
        { key: 'SCHOOL', title: 'دانش‌آموزان مدارس', items: students.filter((s) => Boolean(s.schoolId)) },
      ].map((group) => group.items.length > 0 && <details open key={group.key} className="business-list"><summary className="business-row" style={{ cursor: 'pointer', fontWeight: 700 }}><span>{group.title} ({group.items.length.toLocaleString('fa-IR')})</span></summary>{group.items.map((s) => <div className="business-entry" key={s.id}>
        <span>{s.firstName} {s.lastName} · {s.schoolName || 'مستقل / آزاد'} · کد ملی: {s.nationalId} · موبایل: {s.parentMobileOne}{s.parentMobileTwo ? ` / ${s.parentMobileTwo}` : ''} · <strong>{s.active ? 'فعال' : 'غیرفعال'}</strong></span>
        <Action disabled={busy} onClick={() => setEditingStudent({ id: s.id, firstName: s.firstName, lastName: s.lastName, nationalId: s.nationalId, parentMobileOne: s.parentMobileOne, parentMobileTwo: s.parentMobileTwo || '' })}>ویرایش</Action>
        <Action disabled={busy} onClick={() => adminRun(() => request(`auth/admin/students/${s.id}/active`, 'PUT', { active: !s.active }), s.active ? 'دانش‌آموز غیرفعال شد.' : 'دانش‌آموز فعال شد.')}>{s.active ? 'غیرفعال‌سازی' : 'فعال‌سازی'}</Action>
        <Action disabled={busy} onClick={() => { if (window.confirm('دانش‌آموز به صورت دائمی حذف شود؟')) adminRun(async () => { if (s.active) await request(`auth/admin/students/${s.id}/active`, 'PUT', { active: false }); await request(`auth/admin/students/${s.id}`, 'DELETE') }, 'دانش‌آموز حذف شد.') }}>حذف</Action>
      </div>)}</details>)}
    </Card>
    <Card title="قیمت آزمون و تخفیف"><form className="business-form" onSubmit={(event) => { event.preventDefault(); if (!price.trim() || !Number.isSafeInteger(Number(price)) || Number(price) < 0) return; adminRun(() => request('assessments/payments/admin/price', 'PUT', { amount: Number(price) }), 'قیمت آزمون ثبت شد.') }}><Field label="قیمت آزمون به ریال" type="number" value={price} onChange={setPrice} /><button className="business-button" disabled={busy || !price.trim() || !Number.isSafeInteger(Number(price)) || Number(price) < 0}>ثبت قیمت</button></form>
      <form className="business-form" onSubmit={(event) => {
        event.preventDefault()
        const expiryIsoDate = jalaliToIso(discount.expires_jalali)
        const expiryTimestamp = expiryIsoDate ? Date.parse(`${expiryIsoDate}T${discount.expires_time || '23:59'}:00`) : Number.NaN
        if (!discount.code.trim() || !discount.percent.trim() || !Number.isInteger(Number(discount.percent)) || Number(discount.percent) < 1 || Number(discount.percent) > 100 || !expiryIsoDate || Number.isNaN(expiryTimestamp)) return
        if (discount.scope === 'SCHOOL' && !discount.school_id) return
        if (discount.scope === 'INDIVIDUAL' && !discount.target_national_id.trim() && !discount.target_mobile.trim()) return
        const body = {
          ...(editingDiscountId ? {} : { code: discount.code.trim() }),
          title: discount.title.trim() || null,
          scope: discount.scope,
          school_id: discount.scope === 'SCHOOL' ? discount.school_id : null,
          target_national_id: discount.scope === 'INDIVIDUAL' && discount.target_national_id.trim() ? latinDigits(discount.target_national_id).trim() : null,
          target_mobile: discount.scope === 'INDIVIDUAL' && discount.target_mobile.trim() ? latinDigits(discount.target_mobile).trim() : null,
          max_uses: discount.max_uses.trim() ? Number(discount.max_uses) : null,
          percent: Number(discount.percent),
          expires_at: new Date(expiryTimestamp).toISOString(),
          active: discount.active,
        }
        adminRun(async () => {
          if (editingDiscountId) {
            await request(`assessments/payments/admin/discounts/${editingDiscountId}`, 'PUT', body)
          } else {
            await request('assessments/payments/admin/discounts', 'POST', body)
          }
          setDiscount(emptyDiscount)
          setEditingDiscountId(null)
        }, editingDiscountId ? 'کد تخفیف ویرایش شد.' : 'کد تخفیف ثبت شد.')
      }}><div className="business-grid">
        <Field label="کد تخفیف" value={discount.code} onChange={(code) => setDiscount({ ...discount, code })} />
        <label className="business-field"><span>نوع تخفیف</span><select value={discount.scope} onChange={(event) => setDiscount({ ...discount, scope: event.target.value as DiscountScope })}><option value="SCHOOL">مدرسه‌ای (مخصوص یک مدرسه)</option><option value="INDIVIDUAL">فردی (کد ملی یا موبایل مشخص)</option><option value="GLOBAL">عمومی (برای همه کاربران)</option></select></label>
        <Field label="عنوان تخفیف (اختیاری)" placeholder={discount.scope === 'GLOBAL' ? 'مثلاً کمپین نوروزی یا تخفیف افتتاحیه' : 'توضیح کوتاه (اختیاری)'} value={discount.title} onChange={(title) => setDiscount({ ...discount, title })} />
        <Field label="درصد تخفیف" type="number" value={discount.percent} onChange={(percent) => setDiscount({ ...discount, percent })} />
        <JalaliDateField label="تاریخ انقضا (شمسی)" value={discount.expires_jalali} onChange={(expires_jalali) => setDiscount({ ...discount, expires_jalali })} minYear={currentJalaliYear()} maxYear={currentJalaliYear() + 5} />
        <Field label="ساعت انقضا" type="time" value={discount.expires_time} onChange={(expires_time) => setDiscount({ ...discount, expires_time })} />
        {discount.scope === 'SCHOOL' && <label className="business-field"><span>مدرسه</span><select value={discount.school_id} onChange={(event) => setDiscount({ ...discount, school_id: event.target.value })}><option value="">انتخاب مدرسه</option>{organizations.filter((item) => item.kind === 'SCHOOL' && item.status === 'APPROVED').map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
        {discount.scope === 'INDIVIDUAL' && <><Field label="کد ملی دانش‌آموز هدف (یا موبایل زیر)" value={discount.target_national_id} onChange={(target_national_id) => setDiscount({ ...discount, target_national_id })} /><Field label="موبایل والد هدف (یا کد ملی دانش‌آموز بالا)" value={discount.target_mobile} onChange={(target_mobile) => setDiscount({ ...discount, target_mobile })} /></>}
        <Field label="سقف تعداد مصرف (اختیاری)" type="number" value={discount.max_uses} onChange={(max_uses) => setDiscount({ ...discount, max_uses })} />
      </div>{discount.scope === 'INDIVIDUAL' && !discount.target_national_id.trim() && !discount.target_mobile.trim() && <p className="business-note">برای تخفیف فردی، وارد کردن حداقل یکی از کد ملی هدف یا موبایل والد هدف الزامی است.</p>}<div className="business-entry"><button className="business-button" disabled={busy || !discount.code.trim() || !discount.percent.trim() || !Number.isInteger(Number(discount.percent)) || Number(discount.percent) < 1 || Number(discount.percent) > 100 || !jalaliToIso(discount.expires_jalali) || (discount.scope === 'SCHOOL' && !discount.school_id) || (discount.scope === 'INDIVIDUAL' && !discount.target_national_id.trim() && !discount.target_mobile.trim())}>{editingDiscountId ? 'ذخیره تغییرات تخفیف' : 'ثبت تخفیف'}</button>{editingDiscountId && <Action disabled={busy} onClick={() => { setEditingDiscountId(null); setDiscount(emptyDiscount) }}>انصراف از ویرایش</Action>}</div></form>
      {discounts.map((item) => {
        const scopeLabel = item.scope === 'INDIVIDUAL'
          ? `فردی (${item.target_national_id || item.target_mobile || 'نامشخص'})`
          : item.scope === 'GLOBAL'
            ? 'عمومی'
            : `مدرسه: ${organizations.find((org) => org.id === item.school_id)?.name || item.school_id}`
        return <div className="business-entry" key={item.id}><span>{item.code}{item.title ? ` (${item.title})` : ''} · {item.percent.toLocaleString('fa-IR')}٪ · {scopeLabel}{item.max_uses ? ` · مصرف: ${item.used_count ?? 0}/${item.max_uses}` : ''} · انقضا: {new Date(item.expires_at).toLocaleString('fa-IR')} · {item.active ? 'فعال' : 'غیرفعال'}</span><Action disabled={busy} onClick={() => { const parsedDate = new Date(item.expires_at); setEditingDiscountId(item.id); setDiscount({ code: item.code, title: item.title || '', scope: item.scope || 'SCHOOL', school_id: item.school_id || '', target_national_id: item.target_national_id || '', target_mobile: item.target_mobile || '', max_uses: item.max_uses ? String(item.max_uses) : '', percent: String(item.percent), expires_jalali: isoToJalali(item.expires_at.slice(0, 10)), expires_time: Number.isNaN(parsedDate.getTime()) ? '23:59' : parsedDate.toTimeString().slice(0, 5), active: item.active }) }}>ویرایش</Action><Action disabled={busy} onClick={() => adminRun(() => request(`assessments/payments/admin/discounts/${item.id}/toggle`, 'PATCH'), 'وضعیت کد تخفیف تغییر کرد.')}>{item.active ? 'غیرفعال‌سازی' : 'فعال‌سازی'}</Action></div>
      })}
    </Card></>
}
