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

  listQuestions: (filters: QuestionFilters, signal?: AbortSignal) =>
    adminRequest<PageResult<AdminQuestion>>(ADMIN_API.questions, {
      query: { ...filters },
      signal,
    }),

  createQuestion: (body: AdminQuestionInput) =>
    adminRequest<AdminQuestion>(ADMIN_API.questions, { method: 'POST', body }),

  updateQuestion: (id: string, body: AdminQuestionInput) =>
    adminRequest<AdminQuestion>(ADMIN_API.question(id), { method: 'PUT', body }),

  setQuestionActive: (id: string, active: boolean) =>
    adminRequest<void>(ADMIN_API.questionActive(id), { method: 'PUT', body: { active } }),
}
