import { apiClient, apiRequest } from '@/services/api'
import type {
  AdminRole,
  CreateRoleRequest,
  UpdateRoleRequest,
  AssignRoleRequest,
  AuditLogEntry,
} from '../types/admin.types'

const ADMIN_BASE = '/api/v1/admin'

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
}
