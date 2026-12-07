import { fetchWithSilentRefresh } from '@/features/auth'
import { responseMessage } from '@/services/api/response-message'

export type BusinessRole = 'PARENT' | 'SCHOOL_MANAGER' | 'CLINIC_MANAGER' | 'COUNSELOR'
export interface Application {
  id: string; role: BusinessRole; status: string; firstName: string; lastName: string
  nationalId: string; mobile: string; mobileVerified: boolean; organizationName: string | null
  hasDocument: boolean; reviewNote: string | null
}
export interface Organization {
  id: string; kind: 'SCHOOL' | 'CLINIC'; status: string; name: string; reviewNote: string | null
  centerType: string | null; licenseNumber: string | null; licenseIssuer: string | null
  licenseExpiresOn: string | null; address: string | null; telephone: string | null; hasDocument: boolean
}
export interface Student {
  id: string; schoolId: string; schoolName: string; firstName: string; lastName: string
  nationalId: string; birthDateJalali: string | null; active: boolean
}
export interface StudentDeletionRequest {
  id: string; studentId: string; schoolId: string; studentName: string; reason: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'; reviewNote: string | null; createdAt: string
}
export interface Transfer {
  id: string; studentId: string; status: string; sourceSchoolId: string; destinationSchoolId: string
  studentFirstName: string; studentLastName: string; sourceSchoolName: string; destinationSchoolName: string
}
export interface Payment { id: string; status: string; amount: number; session_id: string | null; grant_synced?: boolean }
export interface Session { session_id: string; status: string; school_name: string | null }

export async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const headers = new Headers({ Accept: 'application/json', 'Accept-Language': 'fa' })
  if (body !== undefined && !(body instanceof FormData)) headers.set('Content-Type', 'application/json')
  const response = await fetchWithSilentRefresh(`/api/v1/${path}`, {
    method, headers, body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  })
  if (!response.ok) {
    throw new Error(await responseMessage(response))
  }
  if (response.status === 204) return undefined as T
  const text = await response.text()
  return text ? JSON.parse(text) as T : undefined as T
}

export async function upload(path: string, file: File) {
  const form = new FormData()
  form.append('file', file)
  return request<void>(path, 'PUT', form)
}
