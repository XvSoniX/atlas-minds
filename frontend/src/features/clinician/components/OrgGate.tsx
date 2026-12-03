import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Building2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PanelCard, PanelSectionTitle } from '@/components/shared'
import { useAuth } from '@/features/auth'
import { request, type Organization } from '@/features/business/api'

type Clinic = { id: string; name: string }
type Membership = { clinicId: string; status: string }

export async function getAvailableClinics(admin: boolean, manager: boolean, counselor: boolean): Promise<Clinic[]> {
  const managed = admin
    ? await request<Organization[]>('auth/admin/organization-applications/all')
    : manager ? await request<Organization[]>('auth/organization-applications') : []
  const available: Clinic[] = managed.filter((item) => item.kind === 'CLINIC' && item.status === 'APPROVED').map(({ id, name }) => ({ id, name }))
  if (counselor && !admin) {
    const memberships = await request<Membership[]>('auth/clinic-memberships')
    const ids = [...new Set(memberships.filter((item) => item.status === 'ACTIVE').map((item) => item.clinicId))]
    const memberClinics = await Promise.all(ids.filter((id) => !available.some((item) => item.id === id)).map((id) => request<Clinic>(`consulting/orgs/${encodeURIComponent(id)}`)))
    available.push(...memberClinics.map(({ id, name }) => ({ id, name })))
  }
  return available
}

export function OrgGate({ children }: { children: (orgId: string) => ReactNode }) {
  const { user, hasRole } = useAuth()
  const admin = hasRole('ADMIN')
  const manager = hasRole('CLINIC_MANAGER')
  const counselor = hasRole('COUNSELOR')
  const [clinics, setClinics] = useState<Clinic[]>([])
  const [selected, setSelected] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const storageKey = `nm.clinician.orgId.${user?.id ?? ''}`

  const load = useCallback(async () => {
    setLoading(true); setError(''); setClinics([]); setSelected('')
    try {
      const available = await getAvailableClinics(admin, manager, counselor)
      setClinics(available)
      let saved = ''
      try { saved = window.sessionStorage.getItem(storageKey) ?? '' } catch { /* storage unavailable */ }
      const next = available.find((item) => item.id === saved)?.id ?? (available.length === 1 ? available[0].id : '')
      setSelected(next)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'دریافت فهرست کلینیک‌ها ناموفق بود.')
    } finally { setLoading(false) }
  }, [admin, manager, counselor, storageKey])

  useEffect(() => { void load() }, [load])

  const choose = (id: string) => {
    setSelected(id)
    try { if (id) window.sessionStorage.setItem(storageKey, id); else window.sessionStorage.removeItem(storageKey) } catch { /* storage unavailable */ }
  }

  return <>
    <PanelCard>
      <PanelSectionTitle icon={Building2} title="انتخاب کلینیک" description="کلینیک‌های تأییدشده و عضویت‌های فعال شما نمایش داده می‌شوند." />
      {loading && <p role="status">در حال دریافت کلینیک‌ها…</p>}
      {error && <div role="alert"><p>{error}</p><Button type="button" onClick={() => void load()}>تلاش دوباره</Button></div>}
      {!loading && !error && !clinics.length && <p>کلینیک تأییدشده یا عضویت فعالی برای این حساب یافت نشد.</p>}
      {!loading && !error && clinics.length > 0 && <label className="panel-field"><span>کلینیک</span><select value={selected} onChange={(event) => choose(event.target.value)}><option value="">انتخاب کلینیک</option>{clinics.map((clinic) => <option key={clinic.id} value={clinic.id}>{clinic.name}</option>)}</select></label>}
    </PanelCard>
    {selected && clinics.some((item) => item.id === selected) && children(selected)}
  </>
}
