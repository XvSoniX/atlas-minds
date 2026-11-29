/**
 * Profile types and domain models matching user-service specifications.
 */

export interface UserProfile {
  id: string
  authUserId: string
  firstName: string
  lastName: string
  dateOfBirth: string // ISO date string (YYYY-MM-DD)
  createdAt: string
  updatedAt: string
}

export interface CreateProfileRequest {
  authUserId: string
  firstName: string
  lastName: string
  dateOfBirth: string // YYYY-MM-DD
}

export interface UpdateProfileRequest {
  firstName: string
  lastName: string
  dateOfBirth: string // YYYY-MM-DD
}

export type AgeBand = 'BAND_A' | 'BAND_B' | 'BAND_C' | 'OUT_OF_RANGE'

export interface ProfileCalculation {
  ageYears: number
  ageBand: AgeBand
  isEligibleForAssessment: boolean
}
