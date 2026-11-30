import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Gavel, ClipboardList, FileSignature, TestTube, Sparkles, ShieldAlert } from 'lucide-react'
import { AppShell } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Card, CardTitle, CardDescription } from '@/components/ui/card'
import { ProtectedRoute, RoleGuard } from '@/features/auth'
import { ApiError } from '@/services/api'
import { clinicianApi } from '../api/clinician.api'
import type { QueueItemResponse } from '../types/clinician.types'
import { ItemJudgeCard } from './item-judge-card'
import { FamilyContextForm } from './family-context-form'
import { ReportImportPanel } from './report-import-panel'

type ClinicianTab = 'judging' | 'family-context' | 'reports'

export function ClinicianWorkspacePage() {
  const [activeTab, setActiveTab] = useState<ClinicianTab>('judging')
  const [queue, setQueue] = useState<QueueItemResponse[]>([])
  const [queueError, setQueueError] = useState<string | null>(null)
  const [selectedTarget, setSelectedTarget] = useState<QueueItemResponse | null>(null)
  const [sessionId, setSessionId] = useState('')
  const [examineeId, setExamineeId] = useState('')

  useEffect(() => {
    let cancelled = false
    clinicianApi
      .getReviewQueue()
      .then((rows) => {
        if (!cancelled) setQueue(rows)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setQueueError(err instanceof ApiError ? err.message : 'صف داوری خوانده نشد.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <ProtectedRoute redirectTo="/login">
      <RoleGuard
        allowedRoles={[
          'CLINICIAN',
          'CLINIC_ADMIN',
          'PSYCHOMETRICIAN',
          'ANALYST',
          'SCHOOL_COUNSELOR',
          'ROLE_ADMIN',
        ]}
        fallback={
          <AppShell title="دسترسی غیرمجاز">
            <Card className="mx-auto max-w-[36rem] rounded-3xl border-destructive/20 bg-card p-6 text-center shadow-sm">
              <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
                <ShieldAlert className="size-6" />
              </div>
              <CardTitle className="text-base font-bold text-foreground">
                دسترسی اختصاصی مشاوران و متخصصان بالینی
              </CardTitle>
              <CardDescription className="mt-1.5 text-xs text-muted-foreground">
                ورود به میزکار تخصصی داوری و امضای کارنامه نیازمند نقش CLINICIAN یا PSYCHOMETRICIAN
                است.
              </CardDescription>
              <div className="mt-5">
                <Button asChild size="sm" className="rounded-xl">
                  <Link to="/">بازگشت به صفحه اصلی</Link>
                </Button>
              </div>
            </Card>
          </AppShell>
        }
      >
        <AppShell
          title="میزکار تخصصی مشاور و متخصص روان‌سنجی (Clinician Workspace)"
          rightPanel={<ClinicianWorkspaceSidebar />}
        >
          <div className="space-y-6">
            {/* Header Banner */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-brand-200/80 bg-linear-to-l from-brand-50 via-white to-brand-100/40 p-6 shadow-sm dark:border-brand-900/50 dark:from-brand-950/40 dark:via-card dark:to-card">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-brand text-brand-foreground shadow-xs">
                    <Sparkles className="size-4" />
                  </span>
                  <span className="text-xs font-semibold text-brand">
                    میزکار روان‌سنجی و مشاوره
                  </span>
                </div>
                <h2 className="text-lg font-bold text-foreground">
                  داوری سؤالات، ثبت بستر خانواده و امضای کارنامه‌ها
                </h2>
                <p className="text-xs text-muted-foreground">
                  نظارت تخصصی انسان در چرخه تصمیم‌گیری (Human-In-The-Loop) پیش از انتشار نتایج
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="rounded-xl border-border-subtle bg-card text-xs"
                >
                  <Link to="/assessment/selection-lab" className="flex items-center gap-1.5">
                    <TestTube className="size-3.5 text-brand" />
                    <span>آزمایشگاه انتخاب سؤال (MFI)</span>
                  </Link>
                </Button>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-border-subtle pb-3">
              <Button
                variant={activeTab === 'judging' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setActiveTab('judging')}
                className="rounded-xl text-xs gap-1.5"
              >
                <Gavel className="size-3.5" />
                <span>داوری و اعتبارسنجی سؤالات (CVI)</span>
              </Button>

              <Button
                variant={activeTab === 'family-context' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setActiveTab('family-context')}
                className="rounded-xl text-xs gap-1.5"
              >
                <ClipboardList className="size-3.5" />
                <span>فرم بستر خانواده (P01–P10)</span>
              </Button>

              <Button
                variant={activeTab === 'reports' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setActiveTab('reports')}
                className="rounded-xl text-xs gap-1.5"
              >
                <FileSignature className="size-3.5" />
                <span>امضا و انتشار کارنامه (HITL)</span>
              </Button>
            </div>

            {/* Tab Views */}
            {activeTab === 'judging' && (
              <div className="space-y-4">
                {queueError && <p className="text-xs text-destructive">{queueError}</p>}
                {queue.length === 0 && !queueError && (
                  <p className="text-xs text-muted-foreground">صف داوری خالی است.</p>
                )}
                <div className="space-y-2">
                  {queue.map((item) => (
                    <button
                      key={`${item.targetId}-${item.targetVersion}`}
                      type="button"
                      onClick={() => setSelectedTarget(item)}
                      className="flex w-full items-center justify-between rounded-xl border border-border-subtle bg-card px-3 py-2 text-start text-xs"
                    >
                      <span className="font-mono">{item.targetId}</span>
                      <span>
                        {item.priority} · {item.totalReviews}
                      </span>
                    </button>
                  ))}
                </div>
                {selectedTarget && (
                  <ItemJudgeCard
                    targetId={selectedTarget.targetId}
                    targetVersion={selectedTarget.targetVersion}
                  />
                )}
              </div>
            )}

            {activeTab === 'family-context' &&
              (sessionId && examineeId ? (
                <FamilyContextForm sessionId={sessionId} examineeId={examineeId} />
              ) : (
                <p className="text-xs text-muted-foreground">
                  نشست و مراجع را از تب امضا انتخاب کنید. شناسهٔ ثابت در این فرم استفاده نمی‌شود.
                </p>
              ))}

            {activeTab === 'reports' && (
              <ReportImportPanel
                onSessionSelected={(nextSessionId, nextExamineeId) => {
                  setSessionId(nextSessionId)
                  setExamineeId(nextExamineeId)
                }}
              />
            )}
          </div>
        </AppShell>
      </RoleGuard>
    </ProtectedRoute>
  )
}

function ClinicianWorkspaceSidebar() {
  return (
    <div className="space-y-6 text-xs">
      <div>
        <h4 className="font-bold text-foreground">راهنمای استانداردهای روان‌سنجی</h4>
        <p className="mt-1 text-muted-foreground leading-relaxed">
          اصول اخلاقی حاکم بر داوری و امضای گزارش در فاز اول AtlasMinds
        </p>
      </div>

      <div className="rounded-2xl border border-border-subtle bg-surface-subtle p-4 space-y-2.5">
        <span className="font-semibold text-foreground">قوانین داوری سؤالات</span>
        <ul className="space-y-1.5 text-[11px] text-muted-foreground leading-relaxed">
          <li>• امتیاز CVI کمتر از ۳ نیازمند بازنگری محتوایی است.</li>
          <li>• اعلام «خارج از تخصص» برای حفظ دقت ضریب روایی الزامی است.</li>
          <li>• پیش‌نویس نظرات به صورت خودکار هر ۱.۱ ثانیه ذخیره می‌شود.</li>
        </ul>
      </div>

      <div className="rounded-2xl border border-border-subtle bg-surface-subtle p-4 space-y-2.5">
        <span className="font-semibold text-foreground">قفل انتشار کارنامه برای والد</span>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          والدین تا زمان امضای رسمی مشاور به کارنامه دسترسی نخواهند داشت. نمرات خام بدون تفسیر ارائه
          نمی‌شوند.
        </p>
      </div>
    </div>
  )
}
