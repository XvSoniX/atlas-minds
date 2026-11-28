import type { AgeBand, ProfileCalculation } from '../types/profile.types'

/**
 * Calculates current age in full years from an ISO birthdate string (YYYY-MM-DD).
 */
export function calculateAge(dateOfBirth: string): number {
  if (!dateOfBirth) return 0
  const birthDate = new Date(dateOfBirth)
  if (isNaN(birthDate.getTime())) return 0

  const today = new Date()
  let age = today.getFullYear() - birthDate.getFullYear()
  const m = today.getMonth() - birthDate.getMonth()

  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--
  }

  return Math.max(0, age)
}

/**
 * Determines cognitive assessment Age Band (8-18 years, 3 bands: A, B, C)
 * according to AtlasMinds psychometric engine standards.
 */
export function calculateAgeBand(ageYears: number): ProfileCalculation {
  if (ageYears >= 8 && ageYears < 11) {
    return {
      ageYears,
      ageBand: 'BAND_A',
      isEligibleForAssessment: true,
    }
  }

  if (ageYears >= 11 && ageYears < 14) {
    return {
      ageYears,
      ageBand: 'BAND_B',
      isEligibleForAssessment: true,
    }
  }

  if (ageYears >= 14 && ageYears <= 18) {
    return {
      ageYears,
      ageBand: 'BAND_C',
      isEligibleForAssessment: true,
    }
  }

  return {
    ageYears,
    ageBand: 'OUT_OF_RANGE',
    isEligibleForAssessment: false,
  }
}

/**
 * Descriptive label for age bands.
 */
export function getAgeBandLabel(band: AgeBand): string {
  switch (band) {
    case 'BAND_A':
      return 'باند الف (۸ تا ۱۱ سال - مقدماتی شناختی)'
    case 'BAND_B':
      return 'باند ب (۱۱ تا ۱۴ سال - تفکر الگوریتمی میانی)'
    case 'BAND_C':
      return 'باند ج (۱۴ تا ۱۸ سال - حل مسئله و درک محاسباتی پیشرفته)'
    default:
      return 'خارج از محدوده سنی آزمون (۸ تا ۱۸ سال)'
  }
}
