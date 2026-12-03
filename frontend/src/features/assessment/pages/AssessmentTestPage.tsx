import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ROUTE_PATHS } from '@/config'
import { AtlasBackground } from '@/components/atlas/AtlasBackground'
import { QuestionStage } from '../components/QuestionStage'
import { ASSESSMENT_QUESTIONS } from '../data/questions'
import { GlassPanel } from '@/components/atlas/GlassPanel'
import { request } from '@/features/business/api'
import { ProtectedRoute } from '@/features/auth/guards'

/**
 * The test itself. It only asks questions; the analysis lives on its own page, so the report
 * opens once the last item is answered instead of sitting under the question card.
 */
export function AssessmentDemoPage() {
  const navigate = useNavigate()
  const [index, setIndex] = useState(1)
  const [answers, setAnswers] = useState<Record<string, string>>({})

  const total = ASSESSMENT_QUESTIONS.length
  const question = ASSESSMENT_QUESTIONS[index - 1]
  const selectedId = answers[question.id] ?? null

  const handleSelect = (id: string) => setAnswers((prev) => ({ ...prev, [question.id]: id }))

  const handleSubmit = () => {
    if (!selectedId) return
    if (index >= total) {
      navigate(ROUTE_PATHS.ASSESSMENT_REPORT, { state: { answers } })
      return
    }
    setIndex((n) => n + 1)
  }

  return (
    <div className="assessment-page relative isolate min-h-screen text-foreground" dir="rtl">
      <AtlasBackground />
      <main className="mx-auto w-full max-w-[56rem] space-y-8 p-4 py-10">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">آزمون توانمندی</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {`${total} سؤال کوتاه؛ بعد از پاسخ به همه، کارنامه تحلیلی باز می‌شود.`}
            </p>
          </div>
          <Link
            className="rounded-full bg-card px-4 py-2 text-primary shadow-sm"
            to={ROUTE_PATHS.HOME}
          >
            بازگشت به خانه
          </Link>
        </header>

        <QuestionStage
          key={question.id}
          index={index}
          total={total}
          prompt={question.prompt}
          choices={question.choices}
          selectedId={selectedId}
          onSelect={handleSelect}
          onSubmit={handleSubmit}
          submitLabel={index >= total ? 'پایان آزمون و مشاهده کارنامه' : 'تأیید و ادامه'}
        />
      </main>
    </div>
  )
}

interface NextQuestion {
  should_stop: boolean
  question: { question_version_id: number; content: string; sequence_number: number; diagram: string | null; options: { key: string; text: string }[] } | null
}

function LiveAssessment() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const session = params.get('session')
  const [next, setNext] = useState<NextQuestion | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const startedAt = useRef(Date.now())
  const idempotencyKey = useRef(crypto.randomUUID())
  const load = useCallback(async () => {
    if (!session) return
    setError('')
    try {
      const result = await request<NextQuestion>(`assessments/${encodeURIComponent(session)}/next-question`)
      if (result.should_stop) { navigate(`/assessment/report?session=${encodeURIComponent(session)}`, { replace: true }); return }
      setNext(result); setSelected(null); startedAt.current = Date.now(); idempotencyKey.current = crypto.randomUUID()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'دریافت سؤال ممکن نشد.') }
  }, [session, navigate])
  useEffect(() => { void load() }, [load])
  const submit = async () => {
    if (!session || !next?.question || !selected || busy) return
    setBusy(true); setError('')
    try {
      await request(`assessments/${encodeURIComponent(session)}/answers`, 'POST', { question_version_id: next.question.question_version_id, answer: { selected_option: selected }, response_time_ms: Math.max(0, Date.now() - startedAt.current), idempotency_key: idempotencyKey.current })
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'ثبت پاسخ ممکن نشد.') }
    finally { setBusy(false) }
  }
  const question = next?.question
  return <div className="assessment-page relative isolate min-h-screen text-foreground" dir="rtl"><AtlasBackground /><main className="mx-auto w-full max-w-[56rem] space-y-8 p-4 py-10">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">آزمون توانمندی</h1><p className="mt-1 text-sm text-muted-foreground">سؤال‌ها متناسب با فرزند شما انتخاب می‌شوند.</p></div><Link className="rounded-full bg-card px-4 py-2 text-primary shadow-sm" to="/workspace">بازگشت به میز کار</Link></header>
    {!session && <GlassPanel className="space-y-4 p-6"><p>برای شروع، ابتدا فرزند و پرداخت را در میز کار انتخاب کنید.</p><Link className="text-primary underline" to="/workspace">رفتن به میز کار</Link></GlassPanel>}
    {error && <GlassPanel className="space-y-3 p-6"><p role="alert">{error}</p>{!question && <button className="text-primary underline" onClick={() => void load()}>تلاش دوباره</button>}</GlassPanel>}
    {session && !question && !error && <GlassPanel className="p-6">در حال دریافت سؤال…</GlassPanel>}
    {question && <QuestionStage key={question.question_version_id} index={question.sequence_number} prompt={question.content} diagram={question.diagram ? { src: question.diagram, alt: 'تصویر سؤال' } : null} choices={question.options.map((option) => ({ id: option.key, label: option.text }))} selectedId={selected} onSelect={setSelected} onSubmit={() => void submit()} submitting={busy} />}
  </main></div>
}

export function AssessmentTestPage() { return <ProtectedRoute><LiveAssessment /></ProtectedRoute> }

export default AssessmentTestPage
