import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Play, Sparkles, AlertCircle, ArrowLeft, ShieldAlert } from 'lucide-react'
import { AppShell } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ProtectedRoute, RoleGuard } from '@/features/auth'
import { ApiError } from '@/services/api'
import { assessmentApi } from '../api/assessment.api'
import type { SelectionTraceResponse } from '../types/assessment.types'

export function SelectionLabPage() {
  const [seed, setSeed] = useState<string>('42')
  const [age, setAge] = useState<string>('12')
  const [maxQuestions, setMaxQuestions] = useState<string>('10')
  const [isRunning, setIsRunning] = useState<boolean>(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [trace, setTrace] = useState<SelectionTraceResponse | null>(null)

  const handleRun = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setIsRunning(true)
    try {
      const res = await assessmentApi.runSelectionTrace({
        seed: Number(seed) || 42,
        student_age: Math.max(8, Math.min(18, Number(age) || 12)),
        max_questions: Math.max(1, Math.min(20, Number(maxQuestions) || 10)),
      })
      setTrace(res)
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message)
      } else if (err instanceof Error) {
        setErrorMsg(err.message)
      } else {
        setErrorMsg('خطا در اجرای شبیه‌سازی انتخاب سؤال.')
      }
    } finally {
      setIsRunning(false)
    }
  }

  return (
    <ProtectedRoute redirectTo="/login">
      <RoleGuard
        allowedRoles={['ROLE_ADMIN', 'CLINICIAN', 'CLINIC_ADMIN', 'PSYCHOMETRICIAN']}
        fallback={
          <AppShell title="دسترسی غیرمجاز">
            <Card className="mx-auto max-w-[36rem] rounded-3xl border-destructive/20 bg-card p-6 text-center shadow-sm">
              <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
                <ShieldAlert className="size-6" />
              </div>
              <CardTitle className="text-base font-bold text-foreground">
                محدودیت دسترسی به آزمایشگاه روان‌سنجی
              </CardTitle>
              <CardDescription className="mt-1.5 text-xs text-muted-foreground">
                آزمایشگاه شبیه‌سازی انتخاب سؤال صرفاً برای نقش‌های ادمین و متخصصان روان‌سنجی طراحی
                شده است.
              </CardDescription>
              <div className="mt-5">
                <Button asChild size="sm" className="rounded-xl">
                  <Link to="/">بازگشت به میز کار</Link>
                </Button>
              </div>
            </Card>
          </AppShell>
        }
      >
        <AppShell title="آزمایشگاه انتخاب سؤال (MFI Simulation)">
          <div className="space-y-6">
            <Card className="rounded-3xl border-border-subtle bg-card shadow-sm">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-brand-subtle text-brand">
                      <Sparkles className="size-5" />
                    </span>
                    <div>
                      <CardTitle className="text-base font-bold text-foreground">
                        آزمایشگاه تست روند انتخاب سؤال (MFI Selection Trace)
                      </CardTitle>
                      <CardDescription className="text-xs">
                        ردیابی محاسبات ریاضی اطلاع فیشر، پوشش ابعاد ۵ گانه و برآورد پیوسته توانایی
                        ($\theta$)
                      </CardDescription>
                    </div>
                  </div>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="rounded-xl border-border-subtle text-xs"
                  >
                    <Link to="/assessment" className="flex items-center gap-1.5">
                      <ArrowLeft className="size-3.5" />
                      <span>ورود به آزمون واقعی</span>
                    </Link>
                  </Button>
                </div>
              </CardHeader>

              <form onSubmit={handleRun}>
                <CardContent className="space-y-4">
                  {errorMsg && (
                    <div className="flex items-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
                      <AlertCircle className="size-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground" htmlFor="sim-seed">
                        دانه شبیه‌سازی (Seed)
                      </label>
                      <Input
                        id="sim-seed"
                        type="number"
                        value={seed}
                        onChange={(e) => setSeed(e.target.value)}
                        disabled={isRunning}
                        className="h-10 rounded-xl border-border-subtle bg-surface-subtle"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground" htmlFor="sim-age">
                        سن آزمودنی شبیه‌سازی‌شده (۸ تا ۱۸)
                      </label>
                      <Input
                        id="sim-age"
                        type="number"
                        min={8}
                        max={18}
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        disabled={isRunning}
                        className="h-10 rounded-xl border-border-subtle bg-surface-subtle"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground" htmlFor="sim-max">
                        حداکثر گویه‌ها
                      </label>
                      <Input
                        id="sim-max"
                        type="number"
                        min={1}
                        max={20}
                        value={maxQuestions}
                        onChange={(e) => setMaxQuestions(e.target.value)}
                        disabled={isRunning}
                        className="h-10 rounded-xl border-border-subtle bg-surface-subtle"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button
                      type="submit"
                      disabled={isRunning}
                      className="rounded-xl shadow-sm shadow-brand/20"
                    >
                      <Play className="size-4" />
                      <span>
                        {isRunning ? 'در حال اجرای شبیه‌سازی...' : 'اجرای ردیابی الگوریتم'}
                      </span>
                    </Button>
                  </div>
                </CardContent>
              </form>
            </Card>

            {/* Trace Results */}
            {trace && (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs font-semibold text-foreground px-1">
                  <span>گام‌های انتخاب سؤال و به‌روزرسانی تخمین توانایی</span>
                  <span className="text-muted-foreground text-[11px]">
                    تعداد گام‌ها: {trace.steps.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {trace.steps.map((step) => {
                    const firstDim = Object.keys(step.theta_after)[0] || 'dimension'
                    const thetaVal = step.theta_after[firstDim] ?? 0
                    const uncertVal = step.uncertainty_after[firstDim] ?? 0

                    return (
                      <Card
                        key={step.step}
                        className="rounded-2xl border-border-subtle bg-card p-4 shadow-2xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="flex size-6 items-center justify-center rounded-lg bg-brand-subtle text-xs font-bold text-brand">
                              {step.step}
                            </span>
                            <span className="font-bold text-foreground">
                              گویه #{step.selected_question_id}
                            </span>
                            <span className="rounded-md border border-border-subtle bg-surface-subtle px-2 py-0.5 text-[10px] text-muted-foreground">
                              نسخه {step.question_version}
                            </span>
                          </div>
                          <div className="flex items-center gap-4 text-xs font-mono">
                            <span className="text-muted-foreground">
                              سختی (b): {step.difficulty.toFixed(2)}
                            </span>
                            <span className="text-muted-foreground">
                              عدم قطعیت: {uncertVal.toFixed(3)}
                            </span>
                            <span className="font-bold text-brand">
                              توانایی جدید: {thetaVal.toFixed(2)}
                            </span>
                          </div>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                          علت انتخاب: {step.selection_reason}
                        </p>
                      </Card>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </AppShell>
      </RoleGuard>
    </ProtectedRoute>
  )
}
