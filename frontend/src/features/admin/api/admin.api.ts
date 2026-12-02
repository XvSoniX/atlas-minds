import { apiClient, apiRequest } from '@/services/api'
import type {
  AdminRole,
  CreateRoleRequest,
  UpdateRoleRequest,
  AssignRoleRequest,
  AuditLogEntry,
} from '../types/admin.types'

const ADMIN_BASE = '/api/v1/admin'
const QUESTION_BANK = '/api/v1/assessments/admin/questions'

export const adminApi = {
  /**
   * List all platform roles.
   */
  async getRoles(): Promise<AdminRole[]> {
    return apiRequest<AdminRole[]>(apiClient, {
      method: 'GET',
      url: `${ADMIN_BASE}/roles`,
    })
  },

  /**
   * Create a new role definition.
   */
  async createRole(payload: CreateRoleRequest): Promise<AdminRole> {
    return apiRequest<AdminRole>(apiClient, {
      method: 'POST',
      url: `${ADMIN_BASE}/roles`,
      data: payload,
    })
  },

  /**
   * Update name or description of an existing role.
   */
  async updateRole(roleId: string, payload: UpdateRoleRequest): Promise<AdminRole> {
    return apiRequest<AdminRole>(apiClient, {
      method: 'PUT',
      url: `${ADMIN_BASE}/roles/${roleId}`,
      data: payload,
    })
  },

  /**
   * Delete an unassigned role.
   */
  async deleteRole(roleId: string): Promise<void> {
    return apiRequest<void>(apiClient, {
      method: 'DELETE',
      url: `${ADMIN_BASE}/roles/${roleId}`,
    })
  },

  /**
   * List roles assigned to a specific user.
   */
  async getUserRoles(userId: string): Promise<AdminRole[]> {
    return apiRequest<AdminRole[]>(apiClient, {
      method: 'GET',
      url: `${ADMIN_BASE}/users/${userId}/roles`,
    })
  },

  /**
   * Assign a role to a user.
   */
  async assignUserRole(userId: string, payload: AssignRoleRequest): Promise<void> {
    return apiRequest<void>(apiClient, {
      method: 'POST',
      url: `${ADMIN_BASE}/users/${userId}/roles`,
      data: payload,
    })
  },

  /**
   * Revoke an assigned role from a user.
   */
  async revokeUserRole(userId: string, roleId: string): Promise<void> {
    return apiRequest<void>(apiClient, {
      method: 'DELETE',
      url: `${ADMIN_BASE}/users/${userId}/roles/${roleId}`,
    })
  },

  /**
   * Retrieve platform audit logs.
   */
  async getAuditLogs(): Promise<AuditLogEntry[]> {
    return apiRequest<AuditLogEntry[]>(apiClient, {
      method: 'GET',
      url: `${ADMIN_BASE}/audit-logs`,
    })
  },

  /**
   * Retrieve specific audit log by ID.
   */
  async getAuditLogById(auditId: string): Promise<AuditLogEntry> {
    return apiRequest<AuditLogEntry>(apiClient, {
      method: 'GET',
      url: `${ADMIN_BASE}/audit-logs/${auditId}`,
    })
  },

  async listQuestions(params?: {
    min_age?: number
    max_age?: number
    status?: string
  }): Promise<QuestionBankItem[]> {
    return apiRequest<QuestionBankItem[]>(apiClient, {
      method: 'GET',
      url: QUESTION_BANK,
      params,
    })
  },

  async createQuestion(payload: CreateQuestionRequest): Promise<QuestionBankItem> {
    return apiRequest<QuestionBankItem>(apiClient, {
      method: 'POST',
      url: QUESTION_BANK,
      data: payload,
    })
  },

  async activateQuestion(questionId: number): Promise<QuestionBankItem> {
    return apiRequest<QuestionBankItem>(apiClient, {
      method: 'POST',
      url: `${QUESTION_BANK}/${questionId}/activate`,
    })
  },
}

export interface QuestionBankItem {
  id: number
  code: string
  content: string
  diagram?: string | null
  options?: { key: string; text: string; order?: number }[]
  min_age: number
  max_age: number
  status: string
  is_active: boolean
}

export interface CreateQuestionRequest {
  code: string
  content: string
  options: { key: string; text: string }[]
  correct_answer: string
  dimensions: Record<string, number>
  difficulty: number
  discrimination: number
  guessing?: number
  min_age: number
  max_age: number
}
