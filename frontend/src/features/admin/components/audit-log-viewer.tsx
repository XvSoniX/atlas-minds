import { FileText, Clock, User, AlertCircle } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuditLogs } from '../hooks/use-audit-logs'

export function AuditLogViewer() {
  const { logs, isLoading, error } = useAuditLogs()

  return (
    <Card className="rounded-3xl border-border-subtle bg-card shadow-sm">
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-xl bg-brand-subtle text-brand">
            <FileText className="size-4.5" />
          </div>
          <div>
            <CardTitle className="text-base font-bold text-foreground">
              لاگ‌های حسابرسی و امنیت (Audit Logs)
            </CardTitle>
            <CardDescription className="text-xs">
              ثبت تاریخچه تغییرات دسترسی‌ها، ایجاد و حذف نقش‌ها در سطح پلتفرم
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle">
          {logs.length === 0 && !isLoading ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              هیچ رویداد حسابرسی تا این لحظه ثبت نشده است.
            </div>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 hover:bg-surface-subtle/40 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-brand">{log.action}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        log.status === 'SUCCESS'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'bg-destructive/10 text-destructive'
                      }`}
                    >
                      {log.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1 font-mono">
                      <User className="size-3" />
                      <span>اقدام‌کننده: {log.actorUserId.slice(0, 8)}...</span>
                    </span>
                    {log.targetUserId && (
                      <span className="font-mono">هدف: {log.targetUserId.slice(0, 8)}...</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock className="size-3" />
                  <span>{new Date(log.occurredAt).toLocaleString('fa-IR')}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  )
}
