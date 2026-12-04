export type AgeBand = 'A' | 'B' | 'C' // A: 8–11, B: 11–14, C: 14–18

export const AGE_BAND_LABEL: Record<AgeBand, string> = {
  A: '۸ تا ۱۱ سال',
  B: '۱۱ تا ۱۴ سال',
  C: '۱۴ تا ۱۸ سال',
}

export type Dimension = 'spatial_reasoning' | 'computational_thinking' | string

export const AGE_BANDS: AgeBand[] = ['A', 'B', 'C']

export interface PageResult<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface AdminOverview {
  totalUsers: number
  activeUsers: number
  totalQuestions: number
  completedSessions: number
  pendingReports: number
}

export interface AdminQuestion {
  id: string
  code: string
  text: string
  options: string[]
  ageBand: AgeBand
  dimension: Dimension
  active: boolean
  reviewStatus: 'PENDING' | 'ACCEPTED' | 'NEEDS_REVISION' | 'REJECTED'
  diagram?: string | null
  correctAnswerIndex?: number
  difficulty?: number
  discrimination?: number
}

export type AdminQuestionInput = Omit<AdminQuestion, 'id' | 'reviewStatus'>

export interface QuestionFilters {
  ageBand?: AgeBand
  dimension?: string
  search?: string
  page: number
  size: number
}
