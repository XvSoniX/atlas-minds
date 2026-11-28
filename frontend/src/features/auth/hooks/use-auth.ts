import { useContext } from 'react'
import { AuthContext, type AuthContextValue } from '../context/auth-context'

const fallbackAuthContext: AuthContextValue = {
  user: null,
  tokens: null,
  isAuthenticated: false,
  isLoading: false,
  login: async () => {},
  register: async () => ({
    id: '',
    identifier: '',
    identifierType: 'USERNAME',
    status: 'PENDING_VERIFICATION',
  }),
  logout: async () => {},
  refreshToken: async () => null,
  hasRole: () => false,
  hasAnyRole: () => false,
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  return context ?? fallbackAuthContext
}
