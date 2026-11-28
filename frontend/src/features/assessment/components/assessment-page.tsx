import { useState } from 'react'
import { AppShell, LoadingSpinner } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ApiError } from '@/services/api'
import { assessmentApi } from '../api/assessment.api'
import type { AssessmentReport, PublicQuestion } from '../types/assessment.types'
import { AssessmentOnboarding } from './assessment-onboarding'
import { AssessmentReportView } from './assessment-report-view'
import { AssessmentRunner } from './assessment-runner'

type Stage = 'onboarding' | 'running' | 'loading-report' | 'report'

export function AssessmentPage() {
  const [stage, setStage] = useState<Stage>('onboarding')
  const [sessionId, setSessionId] = useState<string>('')
  const [currentQuestion, setCurrentQuestion] = useState<PublicQuestion | null>(null)
  const [answeredCount, setAnsweredCount] = useState<number>(0)
  const [report, setReport] = useState<AssessmentReport | null>(null)
  const [isBusy, setIsBusy] = useState<boolean>(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const formatError = (err: unknown): string => {
    if (err instanceof ApiError) {
      const corr = err.correlationId ? ` (کد پیگیری: ${err.correlationId})` : ''
      return `${err.message}${corr}`
    }
    if (err instanceof Error) return err.message
    return 'خطای غیرمنتظره در ارتباط با سرویس آزمون رخ داد.'
  }

  const loadNextOrFinish = async (activeSessionId: string) => {
    const next = await assessmentApi.getNextQuestion(activeSessionId)
    if (next.should_stop || !next.question) {
      setStage('loading-report')
      const finalReport = await assessmentApi.getReport(activeSessionId)
      setReport(finalReport)
      setStage('report')
      return
    }
    setCurrentQuestion(next.question)
    setStage('running')
  }

  const handleStart = async ({ age, profileCode }: { age: number; profileCode: string }) => {
    setErrorMsg(null)
    setIsBusy(true)
    try {
      const started = await assessmentApi.startAssessment({
        age,
        profile_code: profileCode,
        language: 'fa',
      })
      setSessionId(started.session_id)
      setAnsweredCount(0)
      await loadNextOrFinish(started.session_id)
    } catch (err) {
      setErrorMsg(formatError(err))
    } finally {
      setIsBusy(false)
    }
  }

  const handleSubmitAnswer = async ({
    questionVersionId,
    selectedOption,
    responseTimeMs,
    idempotencyKey,
  }: {
    questionVersionId: number
    selectedOption: string
    responseTimeMs: number
    idempotencyKey: string
  }) => {
    if (!sessionId) return
    setErrorMsg(null)
    setIsBusy(true)
    try {
      const res = await assessmentApi.submitAnswer(sessionId, {
        question_version_id: questionVersionId,
        answer: { selected_option: selectedOption },
        response_time_ms: responseTimeMs,
        idempotency_key: idempotencyKey,
      })
      setAnsweredCount(res.response_count)
      await loadNextOrFinish(sessionId)
    } catch (err) {
      setErrorMsg(formatError(err))
    } finally {
      setIsBusy(false)
    }
  }

  const handleRestart = () => {
    setSessionId('')
    setCurrentQuestion(null)
    setAnsweredCount(0)
    setReport(null)
    setErrorMsg(null)
    setStage('onboarding')
  }

  return (
    <AppShell title="محیط آزمون انطباقی شناختی">
      <div className="flex flex-col items-center justify-center py-4">
        {errorMsg && (
          <Card className="mb-6 w-full max-w-[42rem] rounded-2xl border-destructive/30 bg-destructive/10 text-destructive shadow-xs">
            <CardHeader className="py-3">
              <CardTitle className="text-sm font-semibold">خطا در فرآیند سنجش</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pb-3 text-xs leading-relaxed">
              <p>{errorMsg}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setErrorMsg(null)}
                className="rounded-xl border-border-subtle bg-card"
              >
                تلاش مجدد
              </Button>
            </CardContent>
          </Card>
        )}

        {stage === 'onboarding' && (
          <AssessmentOnboarding isSubmitting={isBusy} onStart={handleStart} />
        )}

        {stage === 'running' && currentQuestion && (
          <AssessmentRunner
            key={currentQuestion.question_version_id}
            question={currentQuestion}
            answeredCount={answeredCount}
            isSubmitting={isBusy}
            onSubmitAnswer={handleSubmitAnswer}
          />
        )}

        {stage === 'loading-report' && (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <LoadingSpinner size="lg" label="در حال محاسبه و استنتاج توانایی..." />
            <p className="text-sm font-medium text-foreground">
              سؤالات آزمون به پایان رسید؛ در حال صدور کارنامه تحلیلی...
            </p>
            <p className="text-xs text-muted-foreground">
              برآورد توانایی بر پایه اطلاعات فیشر و مدل ۳PL IRT
            </p>
          </div>
        )}

        {stage === 'report' && report && (
          <AssessmentReportView report={report} onRestart={handleRestart} />
        )}
      </div>
    </AppShell>
  )
}
