/**
 * Public barrel export for features/admin.
 * Only entry point allowed from outside this slice per Vertical Slice Architecture rules.
 */

export * from './types/admin.types'
export { adminApi } from './api/admin.api'
export { useAdminRoles } from './hooks/use-admin-roles'
export { useAuditLogs } from './hooks/use-audit-logs'
export { RoleManagementView } from './components/role-management-view'
export { UserRoleAssignment } from './components/user-role-assignment'
export { AuditLogViewer } from './components/audit-log-viewer'
export { AdminDashboardPage } from './components/admin-dashboard-page'
