import { useState } from 'react'
import { FileSignature, CheckCircle2, AlertCircle, Send, ShieldCheck, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ApiError } from '@/services/api'
import { clinicianApi } from '../api/clinician.api'
import type { ClinicalReportResponse } from '../types/clinician.types'

export interface ReportSigningPanelProps {
  report: ClinicalReportResponse
  onSigned?: (updated: ClinicalReportResponse) => void
}

export function ReportSigningPanel({ report, onSigned }: ReportSigningPanelProps) {
  const [notes, setNotes] = useState(report.clinicianNotes || '')
  const [isSigning, setIsSigning] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const isAlreadySigned = report.status === 'SIGNED_BY_CLINICIAN' || report.status === 'RELEASED'

  const handleSign = async () => {
    setIsSigning(true)
    setErrorMsg(null)
    setSuccessMsg(null)

    try {
      const updated = await clinicianApi.signReport(report.id, {
        clinicianNotes: notes.trim(),
      })
      setSuccessMsg('کارنامه با موفقیت امضا شد و اکنون مجوز انتشار برای والد فعال است.')
      onSigned?.(updated)
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message || 'خطا در امضای کارنامه.')
      } else {
        setErrorMsg('خطای نامشخص در امضای بالینی.')
      }
    } finally {
      setIsSigning(false)
    }
  }

  return (
    <Card className="rounded-3xl border-border-subtle bg-card shadow-sm">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-brand-subtle text-brand">
              <FileSignature className="size-5" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                امضا و انتشار کارنامه تحلیلی (HITL Gate)
              </CardTitle>
              <CardDescription className="text-xs">
                شناسه کارنامه: {report.id} • شناسه آزمودنی: {report.examineeId.slice(0, 8)}...
              </CardDescription>
            </div>
          </div>

          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              isAlreadySigned
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
            }`}
          >
            {isAlreadySigned ? 'امضا و منتشرشده' : 'در انتظار امضای مشاور'}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="rounded-2xl border border-border-subtle bg-surface-subtle p-4 text-xs leading-relaxed text-muted-foreground space-y-1">
          <p className="font-semibold text-foreground flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-brand" />
            <span>شرط دسترسی والدین (Parent Access Policy)</span>
          </p>
          <p className="text-[11px]">
            طبق خط قرمزهای اخلاقی AtlasMinds، والدین تا زمانی که کارنامه توسط مشاور بالینی امضا
            نشود، امکان مشاهده نتایج خام روان‌سنجی را نخواهند داشت.
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            یادداشت و توصیه بالینی مشاور برای خانواده:
          </label>
          <textarea
            rows={4}
            disabled={isAlreadySigned || isSigning}
            placeholder="توصیه‌های تکمیلی، تشویق استعدادهای الگوریتمی و راهنمایی گام‌های بعدی دانش‌آموز..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-2xl border border-border-subtle bg-surface-subtle p-3 text-xs text-foreground focus:border-brand focus:outline-none disabled:opacity-60"
          />
        </div>
      </CardContent>

      <CardFooter className="flex items-center justify-between border-t border-border-subtle bg-surface-subtle/40 px-6 py-4">
        <span className="text-xs text-muted-foreground flex items-center gap-1">
          {isAlreadySigned ? (
            <>
              <Lock className="size-3.5 text-emerald-600" />
              <span>کارنامه با مهر دیجیتال مشاور ثبت گردیده است</span>
            </>
          ) : (
            'تأیید نهایی جهت آزادسازی کارنامه برای والد'
          )}
        </span>

        <Button
          type="button"
          onClick={handleSign}
          disabled={isAlreadySigned || isSigning || !notes.trim()}
          className="rounded-xl shadow-sm shadow-brand/20"
        >
          <Send className="size-3.5" />
          <span>{isAlreadySigned ? 'امضاشده' : 'تأیید و امضای کارنامه'}</span>
        </Button>
      </CardFooter>
    </Card>
  )
}
