import { useEffect, useState } from 'react'
import { FileSignature, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ApiError } from '@/services/api'
import { clinicianApi } from '../api/clinician.api'
import type { ClinicalReportResponse, OrganizationMembership, OrgExaminee } from '../types/clinician.types'
import { ReportSigningPanel } from './report-signing-panel'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface ReportImportPanelProps {
  onSessionSelected?: (sessionId: string, examineeId: string) => void
}

export function ReportImportPanel({ onSessionSelected }: ReportImportPanelProps) {
  const [memberships, setMemberships] = useState<OrganizationMembership[]>([])
  const [examinees, setExaminees] = useState<OrgExaminee[]>([])
  const [pending, setPending] = useState<ClinicalReportResponse[]>([])
  const [orgId, setOrgId] = useState('')
  const [examineeId, setExamineeId] = useState('')
  const [sessionId, setSessionId] = useState('')
  const [summary, setSummary] = useState<string | null>(null)
  const [reportMode, setReportMode] = useState<string | null>(null)
  const [payloadJson, setPayloadJson] = useState<string | null>(null)
  const [savedReport, setSavedReport] = useState<ClinicalReportResponse | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isLoadingReport, setIsLoadingReport] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    clinicianApi
      .getMyMemberships()
      .then((rows) => {
        if (cancelled) return
        const active = rows.filter((row) => row.active)
        setMemberships(active)
        if (active[0]) setOrgId(active[0].orgId)
      })
      .catch((err: unknown) => {
        if (!cancelled) setErrorMsg(formatError(err))
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!orgId) return
    let cancelled = false
    Promise.all([clinicianApi.listExaminees(orgId), clinicianApi.getPendingReports(orgId)])
      .then(([examineeRows, reportRows]) => {
        if (cancelled) return
        setExaminees(examineeRows)
        setPending(reportRows)
        if (!examineeId && examineeRows[0]) setExamineeId(examineeRows[0].id)
      })
      .catch((err: unknown) => {
        if (!cancelled) setErrorMsg(formatError(err))
      })
    return () => {
      cancelled = true
    }
  }, [orgId, examineeId])

  const loadReport = async () => {
    setErrorMsg(null)
    setSavedReport(null)
    if (!UUID_PATTERN.test(sessionId.trim())) {
      setErrorMsg('شناسهٔ نشست آزمون باید UUID باشد.')
      return
    }
    setIsLoadingReport(true)
    try {
      const report = await clinicianApi.getClinicalAssessmentReport(sessionId.trim())
      const serialized = JSON.stringify(report)
      if (/"correct_answer"\s*:/.test(serialized) || /"(difficulty|discrimination|guessing)"\s*:/.test(serialized)) {
        setErrorMsg('کارنامهٔ دریافتی پارامتر یا کلید سؤال دارد و ثبت نمی‌شود.')
        setPayloadJson(null)
        return
      }
      setPayloadJson(serialized)
      setReportMode(typeof report.report_mode === 'string' ? report.report_mode : null)
      setSummary(typeof report.general_summary === 'string' ? report.general_summary : null)
    } catch (err) {
      setPayloadJson(null)
      setErrorMsg(formatError(err))
    } finally {
      setIsLoadingReport(false)
    }
  }

  const saveReport = async () => {
    setErrorMsg(null)
    if (!payloadJson) {
      setErrorMsg('اول کارنامهٔ نشست را بخوانید.')
      return
    }
    if (!UUID_PATTERN.test(orgId.trim()) || !UUID_PATTERN.test(examineeId.trim())) {
      setErrorMsg('سازمان و شناسهٔ مراجع باید UUID باشند.')
      return
    }
    setIsSaving(true)
    try {
      const created = await clinicianApi.createReport({
        orgId: orgId.trim(),
        examineeId: examineeId.trim(),
        assessmentSessionId: sessionId.trim(),
        deterministicPayloadJson: payloadJson,
      })
      setSavedReport(created)
      setPending((current) => [created, ...current.filter((row) => row.id !== created.id)])
      onSessionSelected?.(sessionId.trim(), examineeId.trim())
    } catch (err) {
      setErrorMsg(formatError(err))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card className="rounded-3xl border-border-subtle bg-card shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSignature className="size-4" />
            تحویل کارنامهٔ نشست
          </CardTitle>
          <CardDescription className="text-xs">
            کارنامهٔ قاعده‌محور نشست تمام‌شده خوانده می‌شود و با وضعیت پیش‌نویس برای امضا ثبت می‌گردد.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold">سازمان</span>
            {memberships.length > 0 ? (
              <select
                value={orgId}
                onChange={(event) => setOrgId(event.target.value)}
                className="h-10 w-full rounded-xl border border-border-subtle bg-surface-subtle px-3"
              >
                {memberships.map((membership) => (
                  <option key={membership.id} value={membership.orgId}>
                    {membership.role} — {membership.orgId}
                  </option>
                ))}
              </select>
            ) : (
              <Input value={orgId} onChange={(event) => setOrgId(event.target.value)} className="rounded-xl" />
            )}
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold">مراجع سازمان</span>
            {examinees.length > 0 ? (
              <select
                value={examineeId}
                onChange={(event) => {
                  setExamineeId(event.target.value)
                  onSessionSelected?.(sessionId.trim(), event.target.value)
                }}
                className="h-10 w-full rounded-xl border border-border-subtle bg-surface-subtle px-3"
              >
                {examinees.map((examinee) => (
                  <option key={examinee.id} value={examinee.id}>
                    {examinee.gradeLevel} — {examinee.pseudonymId}
                  </option>
                ))}
              </select>
            ) : (
              <Input
                value={examineeId}
                onChange={(event) => setExamineeId(event.target.value)}
                className="rounded-xl"
                placeholder="UUID پروندهٔ مراجع"
              />
            )}
          </label>
          {pending.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold">کارنامه‌های در انتظار امضا</p>
              {pending.map((report) => (
                <button
                  key={report.id}
                  type="button"
                  className="flex w-full items-center justify-between rounded-xl border border-border-subtle px-3 py-2 text-start text-xs"
                  onClick={() => {
                    setSavedReport(report)
                    setSessionId(report.sessionId)
                    setExamineeId(report.examineeId)
                    onSessionSelected?.(report.sessionId, report.examineeId)
                  }}
                >
                  <span className="font-mono">{report.sessionId}</span>
                  <span>{report.status}</span>
                </button>
              ))}
            </div>
          )}
          <label className="block space-y-1 text-xs">
            <span className="font-semibold">شناسهٔ نشست آزمون</span>
            <Input
              value={sessionId}
              onChange={(event) => {
                const nextSessionId = event.target.value
                setSessionId(nextSessionId)
                if (UUID_PATTERN.test(nextSessionId.trim()) && UUID_PATTERN.test(examineeId.trim())) {
                  onSessionSelected?.(nextSessionId.trim(), examineeId.trim())
                }
              }}
              className="rounded-xl"
              placeholder="session id"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={isLoadingReport} onClick={loadReport}>
              {isLoadingReport ? 'در حال خواندن...' : 'خواندن کارنامه'}
            </Button>
            <Button type="button" disabled={isSaving || !payloadJson} onClick={saveReport}>
              {isSaving ? 'در حال ثبت...' : 'ثبت در پرونده'}
            </Button>
          </div>
          {reportMode && (
            <p className="text-xs text-muted-foreground">حالت گزارش: {reportMode}</p>
          )}
          {summary && <p className="text-sm leading-relaxed text-foreground">{summary}</p>}
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
              <AlertCircle className="size-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {savedReport && (
        <ReportSigningPanel
          report={savedReport}
          onSigned={(updated) => setSavedReport(updated)}
        />
      )}
    </div>
  )
}

function formatError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 409) return 'برای این نشست قبلاً کارنامه ثبت شده است.'
    if (err.status === 403) return 'نقش یا عضویت سازمان برای این خواندن کافی نیست.'
    return err.message
  }
  if (err instanceof Error) return err.message
  return 'خواندن یا ثبت کارنامه ناموفق بود.'
}
