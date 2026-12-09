import { useEffect, useState } from 'react'
import { HeartHandshake } from 'lucide-react'
import { GlassPanel } from '@/components/atlas/GlassPanel'
import { request } from '@/features/business/api'

type Clinic = { id: string; name: string }

export function ClinicReferral({ sessionId }: { sessionId: string }) {
  const [clinics, setClinics] = useState<Clinic[]>([])
  const [sent, setSent] = useState<string[]>([])
  const [selected, setSelected] = useState('')
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    if (!open) return
    let active = true
    setLoading(true)
    setError('')
    Promise.all([
      request<Clinic[]>('auth/available-clinics'),
      request<{ clinic_ids: string[] }>(`assessments/${encodeURIComponent(sessionId)}/referrals`),
    ]).then(([available, referrals]) => {
      if (active) { setClinics(available); setSent(referrals.clinic_ids) }
    }).catch((reason: Error) => { if (active) setError(reason.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [open, sessionId])

  async function send() {
    if (!selected || sending || sent.includes(selected)) return
    setSending(true)
    setError('')
    setSuccess('')
    try {
      await request(`assessments/${encodeURIComponent(sessionId)}/referrals`, 'POST', { clinic_id: selected })
      setSent((previous) => [...previous, selected])
      setSuccess(`کارنامه به ${clinics.find((clinic) => clinic.id === selected)?.name ?? 'کلینیک انتخاب‌شده'} ارسال شد.`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'ارسال کارنامه ناموفق بود.')
    } finally { setSending(false) }
  }

  return <GlassPanel className="space-y-4 p-6 sm:p-8">
    <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary"><HeartHandshake className="h-5 w-5" aria-hidden="true" /></span><h3 className="text-lg font-bold sm:text-xl">ادامه مسیر با همراهی متخصص</h3></div>
    <p className="leading-7">در صورت تمایل می‌توانید کارنامه را برای یک کلینیک تخصصی ارسال کنید.</p>
    {!open && <button type="button" onClick={() => setOpen(true)} className="min-h-12 rounded-full bg-primary px-5 py-3 font-bold text-primary-foreground">انتخاب کلینیک و ارسال کارنامه</button>}
    {open && <div className="space-y-4">
      <p className="text-sm leading-7 text-muted-foreground">با ارسال، کارنامه در کارتابل مدیر و مشاوران کلینیک انتخاب‌شده قرار می‌گیرد. ارسال اختیاری است.</p>
      {loading ? <p role="status">در حال دریافت فهرست کلینیک‌ها…</p> : <>
        <label className="block space-y-2"><span className="block font-semibold">کلینیک تخصصی</span><select value={selected} onChange={(event) => { setSelected(event.target.value); setSuccess('') }} className="w-full rounded-xl border border-input bg-background p-3"><option value="">یک کلینیک انتخاب کنید</option>{clinics.map((clinic) => <option key={clinic.id} value={clinic.id}>{clinic.name}{sent.includes(clinic.id) ? ' — ارسال شده' : ''}</option>)}</select></label>
        {!clinics.length && !error && <p>در حال حاضر کلینیکی برای انتخاب وجود ندارد.</p>}
        <button type="button" disabled={!selected || sent.includes(selected) || sending} onClick={() => void send()} className="min-h-12 rounded-full bg-primary px-5 py-3 font-bold text-primary-foreground disabled:opacity-50">{sending ? 'در حال ارسال…' : sent.includes(selected) ? 'قبلاً ارسال شده' : 'ارسال کارنامه به کلینیک'}</button>
      </>}
      {success && <p role="status" className="text-sm text-emerald-700">{success}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>}
  </GlassPanel>
}
