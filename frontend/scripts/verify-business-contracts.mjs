import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { readFile } from 'node:fs/promises'
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'
import React from 'react'
import ReactDOMServer from 'react-dom/server'

const dom = new JSDOM('', { url: 'http://localhost:3000' })
global.window = dom.window
global.document = dom.window.document
Object.defineProperty(global, 'navigator', { value: dom.window.navigator, configurable: true })
Object.defineProperty(global, 'crypto', { value: webcrypto, configurable: true })

const calls = []
const question = { id: 32, version: 2, code: 'Q32', content: 'متن سؤال',
  options: [{ key: 'A', text: 'یک' }, { key: 'B', text: 'دو' }], min_age: 8, max_age: 11,
  is_active: true, dimensions: { spatial_reasoning: 1 }, difficulty: 0, discrimination: 1 }
global.fetch = async (path, options = {}) => {
  const url = String(path)
  const method = options.method ?? 'GET'
  const body = options.body ? JSON.parse(options.body) : undefined
  calls.push({ url, method, body })
  if (url === '/api/v1/assessments/admin/questions' && method === 'GET') return Response.json([question])
  if (url === '/api/v1/assessments/admin/questions' && method === 'POST') return Response.json(question, { status: 201 })
  if (url === '/api/v1/assessments/admin/questions/32' && method === 'PUT') return Response.json(question)
  if (url === '/api/v1/assessments/admin/questions/32/active' && method === 'PUT') return Response.json(question)
  if (url.startsWith('/api/v1/consulting/reviews/queue')) return Response.json([])
  if (url === '/api/v1/consulting/reviews/ITEM/Q32' && method === 'PUT') return Response.json({ revision: 1, status: 'SUBMITTED' })
  if (url === '/api/v1/internal/simulations/selection-trace') return Response.json({ seed: body.seed, steps: [{ step: 1, selected_question_id: 32, question_code: 'Q32', question_content: 'متن سؤال' }] })
  if (url === '/api/v1/auth/schools/school-1/students' && method === 'POST') return Response.json({ id: 'student-1', ...body })
  if (url === '/api/v1/auth/children' && method === 'POST') return Response.json({ id: 'student-1', ...body })
  return Response.json({ detail: `Unexpected ${method} ${url}` }, { status: 500 })
}

const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { adminApi } = await vite.ssrLoadModule('@/features/admin/api/adminApi')
  const page = await adminApi.listQuestions({ page: 0, size: 20, search: 'Q32' })
  assert.equal(page.totalElements, 1)
  assert.equal(page.content[0].text, 'متن سؤال')
  const input = { code: 'Q32', text: 'متن سؤال', options: ['یک', 'دو'], ageBand: 'A',
    dimension: 'spatial_reasoning', active: true, correctAnswerIndex: 1, difficulty: 0, discrimination: 1 }
  await adminApi.createQuestion(input)
  assert.equal(calls.at(-1).body.correct_answer, 'B')
  assert.deepEqual(calls.at(-1).body.options, [{ key: 'A', text: 'یک' }, { key: 'B', text: 'دو' }])
  await adminApi.updateQuestion('32', { ...input, correctAnswerIndex: undefined, active: false })
  assert.equal(calls.at(-1).method, 'PUT')
  assert.equal(calls.at(-1).body.correct_answer, undefined)

  const { clinicianApi, normalizeQueue } = await vite.ssrLoadModule('@/features/clinician/api/clinicianApi')
  for (const priority of ['CRITICAL', 'DISAGREEMENT', 'REVIEWED']) {
    const normalized = normalizeQueue([{ targetId: 'Q32', targetVersion: '2', priority,
      totalReviews: 2, validReviews: 2, criticalCount: priority === 'CRITICAL' ? 1 : 0 }])
    assert.equal(normalized[0].queue, priority)
    assert.equal(normalized[0].targetVersion, 2)
  }
  const queue = await clinicianApi.reviewQueue('clinic-1')
  assert.equal(queue.length, 1)
  assert.equal(queue[0].targetId, 'Q32')
  assert.equal(queue[0].targetVersion, 2)
  assert.equal(queue[0].queue, 'UNREVIEWED')
  const { matchesAge } = await vite.ssrLoadModule('@/features/clinician/pages/ReviewQueuePage')
  assert.equal(matchesAge({ ageBand: 'A', minAge: 8, maxAge: 12 }, 'A'), true)
  assert.equal(matchesAge({ ageBand: 'A', minAge: 8, maxAge: 12 }, 'B'), false)
  assert.equal(matchesAge({ ageBand: 'B', minAge: 12, maxAge: 14 }, 'B'), true)
  assert.equal(matchesAge({ ageBand: 'C', minAge: 14, maxAge: 18 }, 'B'), false)
  assert.equal(matchesAge({ ageBand: 'C', minAge: 14, maxAge: 18 }, 'C'), true)
  await clinicianApi.saveReview('ITEM', 'Q32', { orgId: 'clinic-1', targetVersion: 2, status: 'SUBMITTED', revision: 0,
    payload: { relevance: 4, suggestedAction: 'KEEP', note: 'مناسب', outOfScope: false } })
  assert.equal(calls.at(-1).body.targetVersion, '2')
  assert.equal(calls.at(-1).body.orgId, 'clinic-1')
  assert.equal(calls.at(-1).body.relevance, 4)
  assert.equal(calls.at(-1).body.notes, '')
  await clinicianApi.saveReview('ITEM', 'Q32', { orgId: 'clinic-1', targetVersion: 2, status: 'SUBMITTED', revision: 1,
    payload: { relevance: 4, suggestedAction: 'NEEDS_REVISION', note: 'صورت سؤال را روشن‌تر کنید', outOfScope: false } })
  assert.equal(calls.at(-1).body.notes, 'صورت سؤال را روشن‌تر کنید')
  await clinicianApi.saveReview('ITEM', 'Q32', { orgId: 'clinic-1', targetVersion: 2, status: 'SUBMITTED', revision: 2,
    payload: { relevance: 1, suggestedAction: 'DROP', note: '', outOfScope: false } })
  assert.equal(calls.at(-1).body.deleteRecommended, true)
  const { ItemReviewForm } = await vite.ssrLoadModule('@/features/clinician/components/ItemReviewForm')
  const formEntry = { ...queue[0], myReview: null }
  const form = (entry) => ReactDOMServer.renderToString(React.createElement(ItemReviewForm, {
    orgId: 'clinic-1', entry, onSaved: () => {}, onConflict: () => {},
  }))
  assert(!form(formEntry).includes('اصلاح موردنیاز'))
  assert(form({ ...formEntry, myReview: { status: 'DRAFT', revision: 1, payload: {
    relevance: 3, suggestedAction: 'NEEDS_REVISION', note: '', outOfScope: false,
  } } }).includes('اصلاح موردنیاز'))

  const { panelNavForRoles } = await vite.ssrLoadModule('@/components/layout/app-sidebar')
  const navPaths = (roles) => panelNavForRoles(roles).map((item) => item.to)
  assert(navPaths(['ADMIN']).includes('/admin/questions'))
  assert(navPaths(['ADMIN']).includes('/admin/selection-lab'))
  assert(!navPaths(['ADMIN', 'COUNSELOR', 'SCHOOL_MANAGER']).some((path) => path.startsWith('/clinician') || path.includes('#organizations')))
  assert(navPaths(['COUNSELOR']).includes('/clinician/reviews'))
  assert(!navPaths(['COUNSELOR']).some((path) => path.startsWith('/admin')))
  assert(navPaths(['PARENT']).includes('/workspace#children'))
  assert(!navPaths(['PARENT']).some((path) => path.startsWith('/admin') || path.startsWith('/clinician')))
  assert(navPaths(['SCHOOL_MANAGER']).includes('/workspace#organizations'))

  const { runSelectionTrace } = await vite.ssrLoadModule('@/features/assessment/selection-lab/api')
  const trace = await runSelectionTrace({ seed: 12345, ageBand: 'C', count: 60 })
  assert.deepEqual(calls.at(-1).body, { seed: 12345, student_age: 16, max_questions: 20 })
  assert.equal(trace.steps[0].itemCode, 'Q32')
  assert.equal(trace.steps[0].prompt, 'متن سؤال')

  const { normalizedStudent } = await vite.ssrLoadModule('@/features/business/student-contract')
  const { request } = await vite.ssrLoadModule('@/features/business/api')
  const registered = normalizedStudent({ firstName: 'آراد', lastName: 'نمونه', nationalId: '۰۰۸۴۵۷۵۹۴۸', parentMobileOne: '۰۹۱۲۳۴۵۶۷۸۹', parentMobileTwo: '' })
  assert.equal(registered.nationalId, '0084575948')
  assert.equal(registered.parentMobileOne, '09123456789')
  assert.throws(() => normalizedStudent({ ...registered, nationalId: '123', parentMobileTwo: '' }), /کد ملی/)
  await request('auth/schools/school-1/students', 'POST', registered)
  await request('auth/children', 'POST', { firstName: 'آراد', lastName: 'نمونه', nationalId: registered.nationalId, birthDateJalali: '1394/01/01' })
  assert.equal(calls.at(-2).body.nationalId, calls.at(-1).body.nationalId)
  const workspace = await readFile(new URL('../src/features/business/WorkspacePage.tsx', import.meta.url), 'utf8')
  for (const path of ['assessments/payments/price', 'assessments/payments/children/${id}', 'assessments/payments/admin/price', 'assessments/payments/admin/discounts']) {
    assert(workspace.includes(path), `Workspace reads ${path} from the assessment payment service`)
  }
  assert(!workspace.includes("'payments/price'"))
  assert(!workspace.includes('`payments/children/${id}`'))
  console.log('Question, review, trace, school and parent contracts verified')
} finally {
  await vite.close()
}
