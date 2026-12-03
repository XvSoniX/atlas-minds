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

export const adminApi = {
  overview: (signal?: AbortSignal) => adminRequest<AdminOverview>(ADMIN_API.overview, { signal }),

  listQuestions: async (filters: QuestionFilters, signal?: AbortSignal): Promise<PageResult<AdminQuestion>> => {
    const items = await adminRequest<{ id: number; code: string; content: string; options: { key?: string; text?: string }[]; min_age: number; max_age: number; is_active: boolean; diagram?: string | null; dimensions?: Record<string, number> }[]>(ADMIN_API.questions, { signal })
    const mapped: AdminQuestion[] = items.map((item) => ({ id: String(item.id), code: item.code, text: item.content, options: item.options.map((option) => option.text || ''), ageBand: item.min_age < 11 ? 'A' : item.min_age < 14 ? 'B' : 'C', dimension: Object.keys(item.dimensions || {})[0] || '', active: item.is_active, diagram: item.diagram }))
    const filtered = mapped.filter((item) => (!filters.ageBand || item.ageBand === filters.ageBand) && (!filters.dimension || item.dimension === filters.dimension) && (!filters.search || `${item.code} ${item.text}`.toLocaleLowerCase().includes(filters.search.toLocaleLowerCase())))
    return { content: filtered.slice(filters.page * filters.size, (filters.page + 1) * filters.size), page: filters.page, size: filters.size, totalElements: filtered.length, totalPages: Math.ceil(filtered.length / filters.size) }
  },

  createQuestion: (body: AdminQuestionInput) =>
    adminRequest<AdminQuestion>(ADMIN_API.questions, { method: 'POST', body }),

  updateQuestion: (id: string, body: AdminQuestionInput) =>
    adminRequest<AdminQuestion>(ADMIN_API.question(id), { method: 'PUT', body }),

  setQuestionActive: (id: string, active: boolean) =>
    adminRequest<void>(ADMIN_API.questionActive(id), { method: 'PUT', body: { active } }),
}
