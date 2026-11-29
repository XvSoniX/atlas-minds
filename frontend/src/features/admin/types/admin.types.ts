/**
 * Types and contracts for Admin Service and administrative features.
 * Matches docs/admin-service-api-contract.md.
 */

export interface AdminRole {
  id: string
  name: string
  description?: string
  userCount?: number
  createdAt?: string
}

export interface CreateRoleRequest {
  name: string
  description?: string
}

export interface UpdateRoleRequest {
  name: string
  description?: string
}

export interface AssignRoleRequest {
  roleId: string
}

export interface AuditLogEntry {
  id: string
  action:
    'ROLE_CREATED' | 'ROLE_UPDATED' | 'ROLE_DELETED' | 'ROLE_ASSIGNED' | 'ROLE_REVOKED' | string
  actorUserId: string
  targetUserId?: string | null
  targetRoleId?: string | null
  details?: Record<string, unknown> | null
  occurredAt: string
  status: 'SUCCESS' | 'FAILURE' | string
}

export interface AuditLogQuery {
  page?: number
  size?: number
  action?: string
  actorUserId?: string
}
