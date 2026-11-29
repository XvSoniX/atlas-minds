import { apiClient, apiRequest } from '@/services/api'

const PARENT_BASE = '/api/v1/consulting/parent/reports'

export interface ParentReportSummary {
  id: string
  examineeId: string
  status: string
  signedAt?: string | null
}

export interface ParentReportDetail {
  id: string
  examineeId: string
  assessmentSessionId: string
  narrative: string
  clinicianNotes?: string | null
  signedAt?: string | null
  status: string
  qualityStatus?: string | null
}

export const parentApi = {
  async listReports(): Promise<ParentReportSummary[]> {
    return apiRequest<ParentReportSummary[]>(apiClient, {
      method: 'GET',
      url: PARENT_BASE,
    })
  },

  async getReport(reportId: string): Promise<ParentReportDetail> {
    return apiRequest<ParentReportDetail>(apiClient, {
      method: 'GET',
      url: `${PARENT_BASE}/${encodeURIComponent(reportId)}`,
    })
  },
}
