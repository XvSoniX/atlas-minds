import { apiClient, apiRequest } from '@/services/api'
import type {
  UserProfile,
  CreateProfileRequest,
  UpdateProfileRequest,
} from '../types/profile.types'

const USERS_BASE = '/api/v1/users'

export const profileApi = {
  /**
   * Fetch user profile by the auth UUID (JWT sub).
   */
  async getByAuthUserId(authUserId: string): Promise<UserProfile> {
    return apiRequest<UserProfile>(apiClient, {
      method: 'GET',
      url: `${USERS_BASE}/by-auth-id/${authUserId}`,
    })
  },

  /**
   * Fetch profile by its primary database UUID.
   */
  async getById(id: string): Promise<UserProfile> {
    return apiRequest<UserProfile>(apiClient, {
      method: 'GET',
      url: `${USERS_BASE}/${id}`,
    })
  },

  /**
   * Create a new user profile record for an authenticated user.
   */
  async createProfile(payload: CreateProfileRequest): Promise<UserProfile> {
    return apiRequest<UserProfile>(apiClient, {
      method: 'POST',
      url: USERS_BASE,
      data: payload,
    })
  },

  /**
   * Update existing profile record.
   */
  async updateProfile(id: string, payload: UpdateProfileRequest): Promise<UserProfile> {
    return apiRequest<UserProfile>(apiClient, {
      method: 'PUT',
      url: `${USERS_BASE}/${id}`,
      data: payload,
    })
  },
}
