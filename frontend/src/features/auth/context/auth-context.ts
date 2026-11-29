import { createContext } from 'react'
import type {
  AuthState,
  LoginRequest,
  RegisterRequest,
  RegisterResponse,
  UserRole,
} from '../types/auth.types'

export interface AuthContextValue extends AuthState {
  login: (credentials: LoginRequest) => Promise<void>
  register: (payload: RegisterRequest) => Promise<RegisterResponse>
  logout: () => Promise<void>
  refreshToken: () => Promise<string | null>
  hasRole: (role: UserRole) => boolean
  hasAnyRole: (roles: UserRole[]) => boolean
}

export const AuthContext = createContext<AuthContextValue | null>(null)
