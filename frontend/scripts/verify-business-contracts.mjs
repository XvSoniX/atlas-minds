import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'

const dom = new JSDOM('', { url: 'http://localhost:3000' })
global.window = dom.window
global.document = dom.window.document
Object.defineProperty(global, 'navigator', { value: dom.window.navigator, configurable: true })
Object.defineProperty(global, 'crypto', { value: webcrypto, configurable: true })
let submitted
global.fetch = async (path, options) => {
  if (String(path).includes('selection-trace')) {
    submitted = JSON.parse(options.body)
    return Response.json({ seed: submitted.seed, steps: [{ step: 1, selected_question_id: 32 }] })
  }
  return Response.json([{ id: 32, code: 'Q32', content: 'متن سؤال', options: [{ key: 'A', text: 'یک' }], min_age: 8, max_age: 11, is_active: true, dimensions: { spatial_reasoning: 1 } }])
}
const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { adminApi } = await vite.ssrLoadModule('@/features/admin/api/adminApi')
  const page = await adminApi.listQuestions({ page: 0, size: 20, search: 'Q32' })
  assert.equal(page.totalElements, 1)
  assert.equal(page.content[0].text, 'متن سؤال')
  assert.equal(page.content[0].dimension, 'spatial_reasoning')
  const { runSelectionTrace } = await vite.ssrLoadModule('@/features/assessment/selection-lab/api')
  const trace = await runSelectionTrace({ seed: 'abc', ageBand: 'C', count: 60 })
  assert.equal(typeof submitted.seed, 'number')
  assert.equal(submitted.student_age, 16)
  assert.equal(submitted.max_questions, 20)
  assert.equal(trace.steps[0].itemCode, '32')
  console.log('Admin question and selection trace contracts verified')
} finally {
  await vite.close()
}
