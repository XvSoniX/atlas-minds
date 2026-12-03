import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { request, type Organization } from '@/features/business/api'

type Counselor = { id: string; firstName: string; lastName: string; mobile: string; status: string }
const empty = { firstName: '', lastName: '', mobile: '' }
const statusNames: Record<string, string> = { PENDING: 'در انتظار اتصال', ACTIVE: 'فعال', TERMINATED: 'قطع همکاری', REJECTED: 'رد شده' }

export function ClinicCounselors() {
  const [clinics, setClinics] = useState<Organization[]>([])
  const [clinic, setClinic] = useState('')
  const [counselors, setCounselors] = useState<Counselor[]>([])
  const [form, setForm] = useState(empty)
  const [editing, setEditing] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    request<Organization[]>('auth/admin/organization-applications/all')
      .then((items) => setClinics(items.filter((item) => item.kind === 'CLINIC' && item.status === 'APPROVED')))
      .catch((reason: Error) => setError(reason.message))
  }, [])

  const load = useCallback(async (id: string) => {
    setCounselors(await request<Counselor[]>(`auth/clinics/${id}/counselors`))
  }, [])

  useEffect(() => {
    setCounselors([])
    setEditing('')
    setForm(empty)
    if (clinic) load(clinic).catch((reason: Error) => setError(reason.message))
  }, [clinic, load])

  const perform = async (operation: () => Promise<unknown>, message: string) => {
    setBusy(true); setError(''); setNotice('')
    try {
      await operation()
      setNotice(message)
      setEditing(''); setForm(empty)
      try { await load(clinic) } catch { setError('عملیات ثبت شد، اما دریافت فهرست مشاوران ناموفق بود.') }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'عملیات انجام نشد.')
    } finally { setBusy(false) }
  }

  const save = (event: FormEvent) => {
    event.preventDefault()
    void perform(() => request(`auth/clinics/${clinic}/counselors${editing ? `/${editing}` : ''}`, editing ? 'PUT' : 'POST', form), editing ? 'اطلاعات مشاور ویرایش شد.' : 'مشاور معرفی شد.')
  }

  return <section className="business-card glass">
    <h2>مدیریت مشاوران کلینیک‌ها</h2>
    <p>کلینیک تأییدشده را انتخاب و مشاوران آن را مدیریت کنید.</p>
    {error && <div className="profile-feedback error" role="alert">{error}</div>}
    {notice && <div className="profile-feedback" role="status">{notice}</div>}
    <label className="business-field"><span>کلینیک</span><select value={clinic} onChange={(event) => { setClinic(event.target.value); setError(''); setNotice('') }}><option value="">انتخاب کلینیک</option>{clinics.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
    {clinic && <>
      <form className="business-form" onSubmit={save}>
        <div className="business-grid">
          <label className="business-field"><span>نام</span><input required value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} /></label>
          <label className="business-field"><span>نام خانوادگی</span><input required value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} /></label>
          <label className="business-field"><span>شماره موبایل</span><input required inputMode="numeric" pattern="09[0-9]{9}" value={form.mobile} onChange={(event) => setForm({ ...form, mobile: event.target.value })} /></label>
        </div>
        <div className="business-actions"><button className="business-button" disabled={busy}>{editing ? 'ثبت ویرایش' : 'معرفی مشاور'}</button>{editing && <button type="button" className="business-button" onClick={() => { setEditing(''); setForm(empty) }}>انصراف</button>}</div>
      </form>
      {counselors.map((item) => <div className="business-entry" key={item.id}><span>{item.firstName} {item.lastName} · {item.mobile} · {statusNames[item.status] || item.status}</span>{['ACTIVE', 'PENDING'].includes(item.status) && <><button type="button" className="business-button" disabled={busy} onClick={() => { setEditing(item.id); setForm({ firstName: item.firstName, lastName: item.lastName, mobile: item.mobile }) }}>ویرایش</button><button type="button" className="business-button" disabled={busy} onClick={() => { if (window.confirm('همکاری این مشاور با کلینیک قطع شود؟')) void perform(() => request(`auth/clinics/${clinic}/counselors/${item.id}`, 'DELETE'), 'همکاری مشاور قطع شد.') }}>قطع همکاری</button></>}</div>)}
    </>}
  </section>
}
