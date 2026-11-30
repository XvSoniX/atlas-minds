import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { AppShell } from '@/components/shared'
import { ProtectedRoute, RoleGuard } from '@/features/auth'
import { ApiError } from '@/services/api'
import { parentApi, type ParentReportDetail } from '../api/parent.api'

export function ParentReportPage() {
  const { reportId = '' } = useParams()
  const [report, setReport] = useState<ParentReportDetail | null>(null)
  const [lockedMessage, setLockedMessage] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!reportId) return
    let cancelled = false
    parentApi
      .getReport(reportId)
      .then((body) => {
        if (cancelled) return
        setReport(body)
        setLockedMessage(null)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setReport(null)
        if (err instanceof ApiError && err.status === 409) {
          setLockedMessage('این کارنامه هنوز امضا نشده است. تا امضای مشاور، متن و نمره نشان داده نمی‌شود.')
          return
        }
        setErrorMsg(err instanceof ApiError ? err.message : 'کارنامه خوانده نشد.')
      })
    return () => {
      cancelled = true
    }
  }, [reportId])

  return (
    <ProtectedRoute redirectTo="/login">
      <RoleGuard allowedRoles={['PARENT']}>
        <AppShell title="کارنامهٔ امضاشده">
          {lockedMessage && (
            <p className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">{lockedMessage}</p>
          )}
          {errorMsg && <p className="text-xs text-destructive">{errorMsg}</p>}
          {report && (
            <article className="space-y-4 rounded-3xl border border-border-subtle bg-card p-6">
              <p className="text-sm leading-relaxed">{report.narrative}</p>
              {report.clinicianNotes && (
                <p className="text-xs text-muted-foreground">یادداشت مشاور: {report.clinicianNotes}</p>
              )}
              <p className="text-xs">وضعیت کیفیت: {report.qualityStatus ?? 'ثبت نشده'}</p>
              <p className="text-xs text-muted-foreground">وضعیت انتشار: {report.status}</p>
            </article>
          )}
        </AppShell>
      </RoleGuard>
    </ProtectedRoute>
  )
}
