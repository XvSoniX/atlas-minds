/**
 * Public barrel export for features/profile.
 * Only entry point allowed from outside this slice per Vertical Slice Architecture rules.
 */

export * from './types/profile.types'
export { profileApi } from './api/profile.api'
export { useProfile } from './hooks/use-profile'
export { ProfileForm } from './components/profile-form'
export type { ProfileFormProps } from './components/profile-form'
export { ProfileCard } from './components/profile-card'
export type { ProfileCardProps } from './components/profile-card'
export { ProfilePage } from './components/profile-page'
export { calculateAge, calculateAgeBand, getAgeBandLabel } from './lib/age-utils'
