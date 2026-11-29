import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/features/auth'
import { ApiError } from '@/services/api'
import { profileApi } from '../api/profile.api'
import { calculateAge, calculateAgeBand } from '../lib/age-utils'
import type {
  UserProfile,
  CreateProfileRequest,
  UpdateProfileRequest,
  ProfileCalculation,
} from '../types/profile.types'

export function useProfile() {
  const { user, isAuthenticated } = useAuth()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const fetchProfile = useCallback(async () => {
    if (!isAuthenticated || !user?.id) {
      setProfile(null)
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setError(null)
    try {
      const data = await profileApi.getByAuthUserId(user.id)
      setProfile(data)
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        // Profile does not exist yet (expected for newly registered users)
        setProfile(null)
      } else if (err instanceof ApiError) {
        setError(err.message || 'خطا در بارگذاری مشخصات کاربری')
      } else {
        setError('خطای غیرمنتظره در ارتباط با سرور')
      }
    } finally {
      setIsLoading(false)
    }
  }, [isAuthenticated, user])

  useEffect(() => {
    let isMounted = true

    const load = async () => {
      if (!isAuthenticated || !user?.id) {
        if (isMounted) {
          setProfile(null)
          setIsLoading(false)
        }
        return
      }

      try {
        const data = await profileApi.getByAuthUserId(user.id)
        if (isMounted) {
          setProfile(data)
          setError(null)
        }
      } catch (err) {
        if (isMounted) {
          if (err instanceof ApiError && err.status === 404) {
            setProfile(null)
          } else if (err instanceof ApiError) {
            setError(err.message || 'خطا در بارگذاری مشخصات کاربری')
          } else {
            setError('خطای غیرمنتظره در ارتباط با سرور')
          }
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    void load()

    return () => {
      isMounted = false
    }
  }, [isAuthenticated, user])

  const saveProfile = async (
    data: Omit<CreateProfileRequest, 'authUserId'>,
  ): Promise<UserProfile> => {
    if (!user?.id) {
      throw new Error('کاربر احراز هویت نشده است.')
    }

    setIsLoading(true)
    setError(null)
    try {
      let savedProfile: UserProfile
      if (profile?.id) {
        // Update existing
        const updatePayload: UpdateProfileRequest = {
          firstName: data.firstName,
          lastName: data.lastName,
          dateOfBirth: data.dateOfBirth,
        }
        savedProfile = await profileApi.updateProfile(profile.id, updatePayload)
      } else {
        // Create new
        const createPayload: CreateProfileRequest = {
          authUserId: user.id,
          firstName: data.firstName,
          lastName: data.lastName,
          dateOfBirth: data.dateOfBirth,
        }
        savedProfile = await profileApi.createProfile(createPayload)
      }
      setProfile(savedProfile)
      return savedProfile
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message || 'خطا در ذخیره مشخصات کاربری')
      } else {
        setError('خطا در ذخیره پروفایل')
      }
      throw err
    } finally {
      setIsLoading(false)
    }
  }

  const ageYears = profile?.dateOfBirth ? calculateAge(profile.dateOfBirth) : 0
  const calculation: ProfileCalculation = calculateAgeBand(ageYears)

  return {
    profile,
    isLoading,
    error,
    isComplete: Boolean(
      profile?.id && profile.firstName && profile.lastName && profile.dateOfBirth,
    ),
    ageYears,
    ageBand: calculation.ageBand,
    isEligibleForAssessment: calculation.isEligibleForAssessment,
    saveProfile,
    refetch: fetchProfile,
  }
}
