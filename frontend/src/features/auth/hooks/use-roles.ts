import { useAuth } from './use-auth'

export function useRoles() {
  const { user, hasRole, hasAnyRole } = useAuth()

  return {
    roles: user?.roles ?? [],
    isAdmin: hasRole('ROLE_ADMIN'),
    isUser: hasRole('ROLE_USER'),
    isClinician: hasRole('CLINICIAN') || hasRole('CLINIC_ADMIN'),
    isParent: hasRole('PARENT'),
    isStudent: hasRole('STUDENT'),
    hasRole,
    hasAnyRole,
  }
}
