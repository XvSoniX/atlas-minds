import { adminRequest } from './client'
import type {
  AdminOverview,
  AdminQuestion,
  AdminQuestionInput,
  PageResult,
  QuestionFilters,
} from '../types'

/**
 * Endpoint contract (through gateway-service).
 *
 * admin-service  (`ROLE_ADMIN`, route `/api/v1/admin/**`):
 *   GET  /api/v1/admin/overview
 *
 * assessment-service (route `/api/v1/assessments/**`):
 *   GET    /api/v1/assessments/admin/questions
 *   POST   /api/v1/assessments/admin/questions
 *   PUT    /api/v1/assessments/admin/questions/{id}
 *   PUT    /api/v1/assessments/admin/questions/{id}/active
 */
export const ADMIN_API = {
  overview: '/api/v1/admin/overview',
  questions: '/api/v1/assessments/admin/questions',
  question: (id: string) => `/api/v1/assessments/admin/questions/${id}`,
  questionActive: (id: string) => `/api/v1/assessments/admin/questions/${id}/active`,
} as const

function questionBody(question: AdminQuestionInput) {
  const min_age = question.ageBand === 'A' ? 8 : question.ageBand === 'B' ? 12 : 14
  const max_age = question.ageBand === 'A' ? 12 : question.ageBand === 'B' ? 14 : 18
  return {
    code: question.code, content: question.text,
    options: question.options.map((text, index) => ({ key: String.fromCharCode(65 + index), text })),
    ...(question.correctAnswerIndex === undefined ? {} : { correct_answer: String.fromCharCode(65 + question.correctAnswerIndex) }),
    dimensions: { [question.dimension]: 1 },
    difficulty: question.difficulty ?? 0, discrimination: question.discrimination ?? 1,
    min_age, max_age, diagram: question.diagram,
  }
}

export const adminApi = {
  overview: (signal?: AbortSignal) => adminRequest<AdminOverview>(ADMIN_API.overview, { signal }),

  listQuestions: async (filters: QuestionFilters, signal?: AbortSignal): Promise<PageResult<AdminQuestion>> => {
    const items = await adminRequest<{ id: number; code: string; content: string; options: { key?: string; text?: string }[]; min_age: number; max_age: number; is_active: boolean; review_status: AdminQuestion['reviewStatus']; diagram?: string | null; dimensions?: Record<string, number>; difficulty: number; discrimination: number }[]>(ADMIN_API.questions, { signal })
    const mapped: AdminQuestion[] = items.map((item) => ({ id: String(item.id), code: item.code, text: item.content, options: item.options.map((option) => option.text || ''), ageBand: item.min_age < 12 ? 'A' : item.min_age < 14 ? 'B' : 'C', dimension: Object.keys(item.dimensions || {})[0] || '', active: item.is_active, reviewStatus: item.review_status ?? 'PENDING', diagram: item.diagram, difficulty: item.difficulty, discrimination: item.discrimination }))
    const filtered = mapped.filter((item) => (!filters.ageBand || item.ageBand === filters.ageBand) && (!filters.dimension || item.dimension === filters.dimension) && (!filters.search || `${item.code} ${item.text}`.toLocaleLowerCase().includes(filters.search.toLocaleLowerCase())))
    return { content: filtered.slice(filters.page * filters.size, (filters.page + 1) * filters.size), page: filters.page, size: filters.size, totalElements: filtered.length, totalPages: Math.ceil(filtered.length / filters.size) }
  },

  createQuestion: async (body: AdminQuestionInput) => {
    const created = await adminRequest<{ id: number }>(ADMIN_API.questions, { method: 'POST', body: questionBody(body) })
    return created
  },

  updateQuestion: async (id: string, body: AdminQuestionInput) => {
    const updated = await adminRequest(ADMIN_API.question(id), { method: 'PUT', body: questionBody(body) })
    return updated
  },

  setQuestionActive: (id: string, active: boolean) =>
    adminRequest<void>(ADMIN_API.questionActive(id), { method: 'PUT', body: { active } }),
}
