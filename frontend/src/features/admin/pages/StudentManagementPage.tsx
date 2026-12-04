import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { PanelHeading } from '@/components/shared'
import { request, type Organization, type StudentDeletionRequest } from '@/features/business/api'
import { normalizedStudent } from '@/features/business/student-contract'
import '@/features/business/workspace.css'

type AdminStudent = {
  id: string; schoolId: string; schoolName: string; firstName: string; lastName: string
  nationalId: string; parentMobileOne: string; parentMobileTwo: string | null; active: boolean
}
const empty = { firstName: '', lastName: '', nationalId: '', parentMobileOne: '', parentMobileTwo: '' }

export default function StudentManagementPage() {
  const [students, setStudents] = useState<AdminStudent[]>([])
  const [schools, setSchools] = useState<Organization[]>([])
  const [deletions, setDeletions] = useState<StudentDeletionRequest[]>([])
  const [schoolId, setSchoolId] = useState('')
  const [editingId, setEditingId] = useState('')
  const [form, setForm] = useState(empty)
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const reload = useCallback(async () => {
    const [studentList, schoolList, requestList] = await Promise.all([
      request<AdminStudent[]>('auth/admin/students'),
      request<Organization[]>('auth/admin/organization-applications/all'),
      request<StudentDeletionRequest[]>('auth/admin/student-deletion-requests'),
    ])
    setStudents(studentList)
    setSchools(schoolList.filter((item) => item.kind === 'SCHOOL' && item.status === 'APPROVED'))
    setDeletions(requestList)
  }, [])
  useEffect(() => { void reload().catch((cause: Error) => setError(cause.message)) }, [reload])

  const run = async (work: () => Promise<unknown>, message: string) => {
    setBusy(true); setError(''); setNotice('')
    try { await work(); await reload(); setNotice(message) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'عملیات انجام نشد.') }
    finally { setBusy(false) }
  }
  const edit = (item: AdminStudent) => {
    setEditingId(item.id); setSchoolId(item.schoolId)
    setForm({ firstName: item.firstName, lastName: item.lastName, nationalId: item.nationalId,
      parentMobileOne: item.parentMobileOne, parentMobileTwo: item.parentMobileTwo || '' })
  }
  const reset = () => { setEditingId(''); setForm(empty) }
  const save = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const body = normalizedStudent(form)
      await request(editingId ? `auth/admin/students/${editingId}` : `auth/admin/students?schoolId=${schoolId}`,
        editingId ? 'PUT' : 'POST', body)
      reset()
    }, 'اطلاعات دانش‌آموز ثبت شد.')
  }
  const visible = students.filter((item) => `${item.firstName} ${item.lastName} ${item.nationalId} ${item.schoolName}`.includes(search.trim()))

  return <div className="panel-page" dir="rtl">
    <PanelHeading title="مدیریت دانش‌آموزان" description="مشاهدهٔ همهٔ دانش‌آموزان، ویرایش، تغییر وضعیت و بررسی درخواست حذف مدیر مدرسه" />
    {error && <div className="profile-feedback error" role="alert">{error}</div>}
    {notice && <div className="profile-feedback success" role="status">{notice}</div>}
    <section className="business-card glass">
      <h2>{editingId ? 'ویرایش دانش‌آموز' : 'افزودن دانش‌آموز'}</h2>
      <form className="business-form" onSubmit={save}>
        <label className="business-field"><span>مدرسه</span><select value={schoolId} disabled={!!editingId} onChange={(event) => setSchoolId(event.target.value)} required><option value="">انتخاب مدرسه</option>{schools.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <div className="business-grid">
          {(['firstName', 'lastName', 'nationalId', 'parentMobileOne', 'parentMobileTwo'] as const).map((field) => <label className="business-field" key={field}><span>{{ firstName: 'نام', lastName: 'نام خانوادگی', nationalId: 'کد ملی', parentMobileOne: 'موبایل والد اول', parentMobileTwo: 'موبایل والد دوم' }[field]}</span><input value={form[field]} onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))} /></label>)}
        </div>
        <div className="business-actions"><button className="business-button" disabled={busy || !schoolId}>{editingId ? 'ذخیرهٔ ویرایش' : 'ثبت دانش‌آموز'}</button>{editingId && <button type="button" className="business-button" onClick={reset}>انصراف</button>}</div>
      </form>
    </section>
    <section className="business-card glass"><h2>همهٔ دانش‌آموزان ({students.length})</h2>
      <label className="business-field"><span>جست‌وجو</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="نام، کد ملی یا مدرسه" /></label>
      <div className="business-list">{visible.map((item) => <div className="business-entry" key={item.id}>
        <span>{item.firstName} {item.lastName} · {item.nationalId} · {item.schoolName} · {item.active ? 'فعال' : 'غیرفعال'} · والد: {item.parentMobileOne}</span>
        <button type="button" className="business-button" onClick={() => edit(item)}>ویرایش</button>
        <button type="button" className="business-button" disabled={busy} onClick={() => void run(() => request(`auth/admin/students/${item.id}/active`, 'PUT', { active: !item.active }), item.active ? 'دانش‌آموز غیرفعال شد.' : 'دانش‌آموز فعال شد.')}>{item.active ? 'غیرفعال‌سازی' : 'فعال‌سازی'}</button>
        {!item.active && <button type="button" className="business-button" disabled={busy} onClick={() => { if (window.confirm('حذف قطعی این دانش‌آموز از دیتابیس؟ این کار فقط برای رکورد بدون ارتباط انجام می‌شود.')) void run(() => request(`auth/admin/students/${item.id}`, 'DELETE'), 'دانش‌آموز حذف شد.') }}>حذف قطعی</button>}
      </div>)}</div>
    </section>
    <section className="business-card glass"><h2>درخواست‌های حذف مدیران مدارس</h2>
      <div className="business-list">{deletions.map((item) => <div className="business-entry" key={item.id}>
        <span>{item.studentName} · {item.reason} · {item.status === 'PENDING' ? 'در انتظار بررسی' : item.status === 'APPROVED' ? 'تأییدشده' : 'ردشده'}</span>
        {item.status === 'PENDING' && <><button type="button" className="business-button" disabled={busy} onClick={() => { if (window.confirm('درخواست حذف قطعی را تأیید می‌کنید؟')) void run(() => request(`auth/admin/student-deletion-requests/${item.id}/decision`, 'POST', { approve: true, note: '' }), 'درخواست تأیید و دانش‌آموز حذف شد.') }}>تأیید حذف</button><button type="button" className="business-button" disabled={busy} onClick={() => { const note = window.prompt('دلیل رد درخواست حذف'); if (note?.trim()) void run(() => request(`auth/admin/student-deletion-requests/${item.id}/decision`, 'POST', { approve: false, note }), 'درخواست رد شد.') }}>رد درخواست</button></>}
      </div>)}</div>
    </section>
  </div>
}
