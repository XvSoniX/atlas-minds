import { apiClient, apiRequest } from '@/services/api'
import type {
  ReviewKind,
  SaveReviewRequest,
  ItemReviewResponse,
  QueueItemResponse,
  FamilyContextRequest,
  FamilyContextResponse,
  SessionQualityRequest,
  SessionQualityResponse,
  SignReportRequest,
  ClinicalReportResponse,
  OrganizationMembership,
  OrgExaminee,
} from '../types/clinician.types'

const CONSULTING_BASE = '/v1/consulting'

export const clinicianApi = {
  /**
   * Save or auto-save review draft or final submission for an item.
   */
  async saveReview(
    kind: ReviewKind,
    targetId: string,
    payload: SaveReviewRequest,
  ): Promise<ItemReviewResponse> {
    return apiRequest<ItemReviewResponse>(apiClient, {
      method: 'PUT',
      url: `${CONSULTING_BASE}/reviews/${kind}/${targetId}`,
      data: payload,
    })
  },

  /**
   * Fetch specific reviewer's review for an item version.
   */
  async getReview(
    kind: ReviewKind,
    targetId: string,
    targetVersion = '1.0',
  ): Promise<ItemReviewResponse> {
    return apiRequest<ItemReviewResponse>(apiClient, {
      method: 'GET',
      url: `${CONSULTING_BASE}/reviews/${kind}/${targetId}`,
      params: { targetVersion },
    })
  },

  /**
   * Fetch item review queues categorized by priority (CRITICAL, DISAGREEMENT, etc.).
   */
  async getReviewQueue(params?: { minAge?: number; maxAge?: number }): Promise<QueueItemResponse[]> {
    return apiRequest<QueueItemResponse[]>(apiClient, {
      method: 'GET',
      url: `${CONSULTING_BASE}/reviews/queue`,
      params,
    })
  },

  /**
   * Save family context questionnaire (P01-P10).
   */
  async saveFamilyContext(
    sessionId: string,
    payload: FamilyContextRequest,
  ): Promise<FamilyContextResponse> {
    return apiRequest<FamilyContextResponse>(apiClient, {
      method: 'PUT',
      url: `${CONSULTING_BASE}/sessions/${sessionId}/family-context`,
      data: payload,
    })
  },

  /**
   * Record testing day session quality checklist.
   */
  async recordSessionQuality(
    sessionId: string,
    payload: SessionQualityRequest,
  ): Promise<SessionQualityResponse> {
    return apiRequest<SessionQualityResponse>(apiClient, {
      method: 'POST',
      url: `${CONSULTING_BASE}/sessions/${sessionId}/quality`,
      data: payload,
    })
  },

  /**
   * Sign clinical assessment report by clinician before release to parent.
   */
  async signReport(reportId: string, payload: SignReportRequest): Promise<ClinicalReportResponse> {
    return apiRequest<ClinicalReportResponse>(apiClient, {
      method: 'POST',
      url: `${CONSULTING_BASE}/reports/${reportId}/sign`,
      data: payload,
    })
  },

  /**
   * List pending reports for a clinic/organization.
   */
  async getMyMemberships(): Promise<OrganizationMembership[]> {
    return apiRequest<OrganizationMembership[]>(apiClient, {
      method: 'GET',
      url: `${CONSULTING_BASE}/me/memberships`,
    })
  },

  async getClinicalAssessmentReport(sessionId: string): Promise<Record<string, unknown>> {
    return apiRequest<Record<string, unknown>>(apiClient, {
      method: 'GET',
      url: `/v1/assessments/${encodeURIComponent(sessionId)}/clinical-report`,
    })
  },

  async createReport(payload: {
    orgId: string
    examineeId: string
    assessmentSessionId: string
    deterministicPayloadJson: string
  }): Promise<ClinicalReportResponse> {
    const body = await apiRequest<ClinicalReportResponse & { assessmentSessionId: string }>(
      apiClient,
      {
        method: 'POST',
        url: `${CONSULTING_BASE}/reports`,
        data: payload,
      },
    )
    return {
      ...body,
      sessionId: body.assessmentSessionId ?? body.sessionId,
    }
  },

  async getPendingReports(orgId: string): Promise<ClinicalReportResponse[]> {
    const rows = await apiRequest<Array<ClinicalReportResponse & { assessmentSessionId?: string }>>(
      apiClient,
      {
        method: 'GET',
        url: `${CONSULTING_BASE}/orgs/${orgId}/reports/pending`,
      },
    )
    return rows.map((row) => ({
      ...row,
      sessionId: row.assessmentSessionId ?? row.sessionId,
    }))
  },

  async listExaminees(orgId: string): Promise<OrgExaminee[]> {
    return apiRequest<OrgExaminee[]>(apiClient, {
      method: 'GET',
      url: `${CONSULTING_BASE}/orgs/${orgId}/examinees`,
    })
  },
}
