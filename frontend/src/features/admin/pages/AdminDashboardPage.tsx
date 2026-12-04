import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { PanelHeading } from '@/components/shared'
import { ROUTE_PATHS } from '@/config'
import { AdminPanel } from '@/features/business/WorkspacePage'
import { ClinicCounselors } from '../components/ClinicCounselors'
import { SupportPanel } from '@/features/business/SupportPanel'
import '@/features/business/workspace.css'

export default function AdminDashboardPage() {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 5000)
    return () => window.clearTimeout(timer)
  }, [notice])

  const run = async (operation: () => Promise<unknown>, message = 'عملیات با موفقیت انجام شد.') => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await operation()
      setNotice(message)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'عملیات انجام نشد.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="panel-page" dir="rtl">
      <PanelHeading title="پنل مدیریت" description="بررسی درخواست‌ها، مدیریت آزمون و دسترسی به ابزارهای تخصصی" />
      {(busy || error || notice) && <div className={`business-toast ${error ? 'is-error' : ''}`} role={error ? 'alert' : 'status'} aria-live="polite">
        {busy && <span className="business-spinner" aria-hidden="true" />}
        <span>{busy ? 'در حال انجام عملیات…' : error || notice}</span>
        {!busy && <button type="button" aria-label="بستن پیام" onClick={() => { setError(''); setNotice('') }}>×</button>}
      </div>}
      <div className="admin-bottom-grid">
        <Link to={ROUTE_PATHS.ADMIN_QUESTIONS} className="admin-panel selection-lab-card"><div className="lab-copy"><h2>بانک سؤالات</h2><p>مدیریت و ویرایش سؤال‌های آزمون</p></div></Link>
        <Link to={ROUTE_PATHS.ADMIN_STUDENTS} className="admin-panel selection-lab-card"><div className="lab-copy"><h2>مدیریت دانش‌آموزان</h2><p>بررسی همهٔ دانش‌آموزان و درخواست‌های حذف</p></div></Link>
        <Link to={ROUTE_PATHS.ADMIN_SELECTION_LAB} className="admin-panel selection-lab-card"><div className="lab-copy"><h2>آزمایشگاه انتخاب سؤال</h2><p>بررسی انتخاب سؤال‌های آزمون</p></div></Link>
      </div>
      <div className="business-section"><SupportPanel admin /><AdminPanel busy={busy} run={run} /><ClinicCounselors /></div>
    </div>
  )
}
