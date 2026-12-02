/**
 * Types and contracts for Clinician and Consulting features.
 * Matches consulting-service DTOs and specifications in SKILL.md.
 */

export type ReviewKind = 'ITEM' | 'DIMENSION_RUBRIC' | 'ASSESSMENT_PROFILE' | string

export type ReviewStatus = 'DRAFT' | 'SUBMITTED' | string

export type ReviewDecision = 'ACCEPTED' | 'REJECTED' | 'NEEDS_REVISION'

export interface SaveReviewRequest {
  orgId?: string
  targetVersion: string
  status: ReviewStatus
  expectedRevision?: number
  decision?: ReviewDecision
  minAge?: number
  maxAge?: number
  relevance?: number // 1 to 4 (CVI relevance rating)
  outOfExpertise?: boolean
  keyIssue?: boolean
  deleteRecommended?: boolean
  suggestedAction?: string
  notes?: string
  rawPayloadJson?: string
}

export interface ItemReviewResponse {
  id: string
  orgId?: string
  reviewerUserId: string
  kind: ReviewKind
  targetId: string
  targetVersion: string
  status: ReviewStatus
  revision: number
  relevance?: number
  outOfExpertise?: boolean
  keyIssue?: boolean
  deleteRecommended?: boolean
  suggestedAction?: string
  notes?: string
  createdAt: string
  updatedAt: string
}

export interface QueueItemResponse {
  targetId: string
  targetVersion: string
  priority: 'CRITICAL' | 'DISAGREEMENT' | 'UNREVIEWED' | 'REVIEWED' | string
  cvi?: number | null
  totalReviews: number
  validReviews: number
  criticalCount: number
  decision?: ReviewDecision | null
  notes?: string | null
  minAge?: number | null
  maxAge?: number | null
}

export interface OrgExaminee {
  id: string
  orgId: string
  pseudonymId: string
  studentAuthUserId?: string | null
  birthYearMonth: string
  gradeLevel: string
}

export interface FamilyContextRequest {
  examineeId: string
  formVersion: string
  versionNo?: number
  answersJson: string // P01-P10 questionnaire answers
}

export interface FamilyContextResponse {
  id: string
  sessionId: string
  examineeId: string
  formVersion: string
  versionNo: number
  answersJson: string
  createdAt: string
}

export type QualityDisposition = 'INTERPRETABLE' | 'CAUTION' | 'INSUFFICIENT'

export interface SessionQualityRequest {
  childCheck: string
  proctorEvents: string
  disposition: QualityDisposition
  cautionReason?: string
}

export interface SessionQualityResponse {
  id: string
  sessionId: string
  childCheck: string
  proctorEvents: string
  disposition: QualityDisposition
  cautionReason?: string
  recordedAt: string
}

export interface SignReportRequest {
  clinicianNotes?: string
}

export interface OrganizationMembership {
  id: string
  orgId: string
  authUserId: string
  role: string
  active: boolean
  joinedAt: string
}

export interface ClinicalReportResponse {
  id: string
  orgId: string
  examineeId: string
  sessionId: string
  assessmentSessionId?: string
  status:
    | 'DRAFT_REVIEW_REQUIRED'
    | 'CLINICIAN_REVIEW'
    | 'PENDING_REVIEW'
    | 'SIGNED_BY_CLINICIAN'
    | 'RELEASED'
    | string
  clinicianUserId?: string
  clinicianNotes?: string
  signedAt?: string
  createdAt: string
  updatedAt: string
  deterministicPayloadJson?: string
}
