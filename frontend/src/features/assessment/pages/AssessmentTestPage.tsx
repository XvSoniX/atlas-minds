import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ROUTE_PATHS } from '@/config'
import { AtlasBackground } from '@/components/atlas/AtlasBackground'
import { QuestionStage } from '../components/QuestionStage'
import { ASSESSMENT_QUESTIONS } from '../data/questions'

/**
 * The test itself. It only asks questions; the analysis lives on its own page, so the report
 * opens once the last item is answered instead of sitting under the question card.
 */
export function AssessmentTestPage() {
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

export default AssessmentTestPage
