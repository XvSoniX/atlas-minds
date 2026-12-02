import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Gavel, ClipboardList, FileSignature, TestTube, Sparkles, ShieldAlert } from 'lucide-react'
import { AppShell } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Card, CardTitle, CardDescription } from '@/components/ui/card'
import { adminApi, type QuestionBankItem } from '@/features/admin/api/admin.api'
import { ProtectedRoute, RoleGuard } from '@/features/auth'
import { ApiError } from '@/services/api'
import { clinicianApi } from '../api/clinician.api'
import type { QueueItemResponse, ReviewDecision } from '../types/clinician.types'
import { ItemJudgeCard } from './item-judge-card'
import { FamilyContextForm } from './family-context-form'
import { ReportImportPanel } from './report-import-panel'

type ClinicianTab = 'judging' | 'family-context' | 'reports'
type AgeBandFilter = 'ALL' | '8-12' | '12-14' | '14-18'

const AGE_BAND_OPTIONS: { value: AgeBandFilter; label: string; min?: number; max?: number }[] = [
  { value: 'ALL', label: 'همه رده‌های سنی (۸ تا ۱۸ سال)' },
  { value: '8-12', label: 'باند الف: ۸ تا ۱۲ سال (دبستان)', min: 8, max: 12 },
  { value: '12-14', label: 'باند ب: ۱۲ تا ۱۴ سال (متوسطه اول)', min: 12, max: 14 },
  { value: '14-18', label: 'باند ج: ۱۴ تا ۱۸ سال (متوسطه دوم)', min: 14, max: 18 },
]

interface ReviewableQuestionRow {
  code: string
  content: string
  diagram?: string | null
  options: { key: string; text: string }[]
  minAge?: number
  maxAge?: number
  assessmentStatus: string
  isActive: boolean
  decision?: ReviewDecision | null
  notes?: string | null
  priority?: string
  totalReviews: number
}

export function ClinicianWorkspacePage() {
  const [activeTab, setActiveTab] = useState<ClinicianTab>('judging')
  const [ageBandFilter, setAgeBandFilter] = useState<AgeBandFilter>('8-12')
  const [questions, setQuestions] = useState<QuestionBankItem[]>([])
  const [queue, setQueue] = useState<QueueItemResponse[]>([])
  const [queueError, setQueueError] = useState<string | null>(null)
  const [selectedCode, setSelectedCode] = useState<string | null>(null)
  const [sessionId, setSessionId] = useState('')
  const [examineeId, setExamineeId] = useState('')

  const selectedAgeParams = useMemo(() => {
    const found = AGE_BAND_OPTIONS.find((opt) => opt.value === ageBandFilter)
    return found?.min !== undefined && found?.max !== undefined
      ? { min: found.min, max: found.max }
      : undefined
  }, [ageBandFilter])

  const loadReviewData = useCallback(async () => {
    setQueueError(null)
    try {
      const [qRows, reviewRows] = await Promise.all([
        adminApi
          .listQuestions(
            selectedAgeParams
              ? { min_age: selectedAgeParams.min, max_age: selectedAgeParams.max }
              : undefined,
          )
          .catch(() => [] as QuestionBankItem[]),
        clinicianApi
          .getReviewQueue(
            selectedAgeParams
              ? { minAge: selectedAgeParams.min, maxAge: selectedAgeParams.max }
              : undefined,
          )
          .catch((err: unknown) => {
            setQueueError(err instanceof ApiError ? err.message : 'صف داوری خوانده نشد.')
            return [] as QueueItemResponse[]
          }),
      ])
      setQuestions(qRows)
      setQueue(reviewRows)
    } catch (err: unknown) {
      setQueueError(err instanceof ApiError ? err.message : 'اطلاعات داوری خوانده نشد.')
    }
  }, [selectedAgeParams])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadReviewData()
    }, 0)
    return () => {
      window.clearTimeout(timer)
    }
  }, [loadReviewData])

  const mergedItems: ReviewableQuestionRow[] = useMemo(() => {
    const byCode = new Map<string, ReviewableQuestionRow>()
    for (const q of questions) {
      byCode.set(q.code, {
        code: q.code,
        content: q.content,
        diagram: q.diagram,
        options: q.options ?? [],
        minAge: q.min_age,
        maxAge: q.max_age,
        assessmentStatus: q.status,
        isActive: q.is_active,
        decision:
          q.status === 'PUBLISHED' && q.is_active
            ? 'ACCEPTED'
            : q.status === 'ARCHIVED'
              ? 'REJECTED'
              : q.status === 'DRAFT'
                ? 'NEEDS_REVISION'
                : null,
        notes: null,
        totalReviews: 0,
      })
    }
    for (const r of queue) {
      const existing = byCode.get(r.targetId)
      if (existing) {
        existing.decision = r.decision ?? existing.decision
        existing.notes = r.notes ?? existing.notes
        existing.priority = r.priority
        existing.totalReviews = r.totalReviews
      } else {
        byCode.set(r.targetId, {
          code: r.targetId,
          content: `داوری هدف ${r.targetId}`,
          options: [],
          minAge: r.minAge ?? undefined,
          maxAge: r.maxAge ?? undefined,
          assessmentStatus: r.decision === 'ACCEPTED' ? 'PUBLISHED' : 'DRAFT',
          isActive: r.decision === 'ACCEPTED',
          decision: r.decision ?? null,
          notes: r.notes ?? null,
          priority: r.priority,
          totalReviews: r.totalReviews,
        })
      }
    }
    return Array.from(byCode.values())
  }, [questions, queue])

  const selectedItem = useMemo(
    () => mergedItems.find((item) => item.code === selectedCode) ?? null,
    [mergedItems, selectedCode],
  )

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
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface-subtle p-3">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-foreground">فیلتر رده سنی سؤالات:</span>
                    <select
                      aria-label="فیلتر رده سنی داوری"
                      value={ageBandFilter}
                      onChange={(event) => {
                        setAgeBandFilter(event.target.value as AgeBandFilter)
                        setSelectedCode(null)
                      }}
                      className="h-9 rounded-xl border border-border-subtle bg-card px-3 text-xs text-foreground"
                    >
                      {AGE_BAND_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    تعداد سؤالات این بازه: {mergedItems.length}
                  </span>
                </div>

                {queueError && <p className="text-xs text-destructive">{queueError}</p>}
                {mergedItems.length === 0 && !queueError && (
                  <p className="text-xs text-muted-foreground">سؤالی در این رده سنی یافت نشد.</p>
                )}

                <div className="max-h-72 space-y-2 overflow-y-auto pl-1">
                  {mergedItems.map((item) => {
                    const badgeText =
                      item.decision === 'ACCEPTED'
                        ? 'تأییدشده (فعال در آزمون)'
                        : item.decision === 'REJECTED'
                          ? 'رد شده (غیرفعال)'
                          : item.decision === 'NEEDS_REVISION'
                            ? 'نیازمند اصلاح (غیرفعال)'
                            : 'در انتظار بررسی'
                    const badgeColor =
                      item.decision === 'ACCEPTED'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : item.decision === 'REJECTED'
                          ? 'text-destructive'
                          : item.decision === 'NEEDS_REVISION'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-muted-foreground'

                    return (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => setSelectedCode(item.code)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-start text-xs transition-colors cursor-pointer ${
                          selectedCode === item.code
                            ? 'border-brand bg-brand-subtle/40'
                            : 'border-border-subtle bg-card hover:border-brand/40'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-semibold text-foreground">{item.code}</span>
                            {item.minAge !== undefined && item.maxAge !== undefined && (
                              <span className="rounded-md bg-surface-subtle px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                {item.minAge}–{item.maxAge} سال
                              </span>
                            )}
                          </div>
                          <p className="mt-1 truncate text-muted-foreground">{item.content}</p>
                        </div>
                        <span className={`shrink-0 font-semibold ${badgeColor}`}>{badgeText}</span>
                      </button>
                    )
                  })}
                </div>

                {selectedItem && (
                  <ItemJudgeCard
                    key={selectedItem.code}
                    targetId={selectedItem.code}
                    targetVersion="1.0"
                    questionText={selectedItem.content}
                    diagram={selectedItem.diagram}
                    options={selectedItem.options}
                    minAge={selectedItem.minAge}
                    maxAge={selectedItem.maxAge}
                    initialDecision={selectedItem.decision}
                    initialNotes={selectedItem.notes}
                    onComplete={() => {
                      void loadReviewData()
                    }}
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
