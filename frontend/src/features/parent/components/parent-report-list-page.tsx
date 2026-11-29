import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { AppShell } from '@/components/shared'
import { ProtectedRoute, RoleGuard } from '@/features/auth'
import { parentApi, type ParentReportSummary } from '../api/parent.api'

export function ParentReportListPage() {
  const [reports, setReports] = useState<ParentReportSummary[]>([])
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    parentApi
      .listReports()
      .then((rows) => {
        if (!cancelled) setReports(rows)
      })
      .catch(() => {
        if (!cancelled) setErrorMsg('فهرست کارنامه‌ها خوانده نشد.')
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <ProtectedRoute redirectTo="/login">
      <RoleGuard allowedRoles={['PARENT']}>
        <AppShell title="کارنامه‌های فرزند">
          {errorMsg && <p className="text-xs text-destructive">{errorMsg}</p>}
          {reports.length === 0 && !errorMsg && (
            <p className="text-xs text-muted-foreground">هنوز کارنامه‌ای برای این والد ثبت نشده است.</p>
          )}
          <div className="space-y-2">
            {reports.map((report) => (
              <Link
                key={report.id}
                to={`/parent/reports/${report.id}`}
                className="flex items-center justify-between rounded-2xl border border-border-subtle bg-card px-4 py-3 text-xs"
              >
                <span>{report.status}</span>
                <span className="font-mono">{report.id}</span>
              </Link>
            ))}
          </div>
        </AppShell>
      </RoleGuard>
    </ProtectedRoute>
  )
}
