import { panelRequest } from './client'
import {
  EMPTY_ITEM_REVIEW,
  type ChildCheckAnswer,
  type FamilyContextAnswers,
  type FamilyContextResponse,
  type ItemReviewPayload,
  type PendingReport,
  type ReportSignRequest,
  type ReviewKind,
  type ReviewQueueEntry,
  type ReviewQueueName,
  type ReviewSaveRequest,
  type ReviewSaveResponse,
  type ReviewStatus,
  type SessionDisposition,
  type SessionQualityPayload,
  type SuggestedAction,
} from '../types'

/**
 * consulting-service contract (through gateway-service, route `/api/v1/consulting/**`).
 * Mirrors ARASH-03 / AIDA-06; every path is defined once here.
 */
export const CONSULTING_API = {
  questions: '/api/v1/assessments/admin/questions',
  reviewQueue: '/api/v1/consulting/reviews/queue',
  review: (kind: ReviewKind, targetId: string) =>
    `/api/v1/consulting/reviews/${kind}/${encodeURIComponent(targetId)}`,
  resolutions: '/api/v1/consulting/resolutions',
  familyContext: (sessionId: string) =>
    `/api/v1/consulting/sessions/${encodeURIComponent(sessionId)}/family-context`,
  sessionQuality: (sessionId: string) =>
    `/api/v1/consulting/sessions/${encodeURIComponent(sessionId)}/quality`,
  pendingReports: (orgId: string) =>
    `/api/v1/consulting/orgs/${encodeURIComponent(orgId)}/reports/pending`,
  signReport: (reportId: string) =>
    `/api/v1/consulting/reports/${encodeURIComponent(reportId)}/sign`,
} as const

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined

const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

const asString = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : fallback

const asNumber = (value: unknown, fallback = 0): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback

const isQueueName = (value: unknown): value is ReviewQueueName =>
  value === 'CRITICAL' || value === 'DISAGREEMENT' || value === 'REVIEWED' || value === 'UNREVIEWED'

const isReviewKind = (value: unknown): value is ReviewKind =>
  value === 'ITEM' || value === 'DECISION' || value === 'CASE'

const asStatus = (value: unknown): ReviewStatus => (value === 'SUBMITTED' ? 'SUBMITTED' : 'DRAFT')

const asAction = (value: unknown): SuggestedAction => {
  const allowed: SuggestedAction[] = [
    'KEEP',
    'NEEDS_REVISION',
    'DROP',
  ]
  return allowed.includes(value as SuggestedAction) ? (value as SuggestedAction) : 'KEEP'
}

const asRelevance = (value: unknown): ItemReviewPayload['relevance'] => {
  const score = asNumber(value, 3)
  if (score <= 1) return 1
  if (score === 2) return 2
  if (score === 3) return 3
  return 4
}

function normalizePayload(value: unknown): ItemReviewPayload {
  const record = asRecord(value)
  if (!record) return { ...EMPTY_ITEM_REVIEW }
  return {
    relevance: asRelevance(record.relevance),
    suggestedAction: asAction(record.suggestedAction ?? record.suggested_action ?? record.action),
    note: asString(record.note ?? record.notes),
    outOfScope: record.outOfScope === true || record.out_of_scope === true,
  }
}

function normalizeEntry(value: unknown, fallbackQueue: ReviewQueueName): ReviewQueueEntry | null {
  const record = asRecord(value)
  if (!record) return null
  const targetId = asString(
    record.targetId ?? record.target_id ?? record.itemCode ?? record.item_code,
  )
  if (!targetId) return null

  const queue = isQueueName(record.queue) ? record.queue : isQueueName(record.priority) ? record.priority : fallbackQueue
  const myReview = asRecord(record.myReview ?? record.my_review)

  return {
    kind: isReviewKind(record.kind) ? record.kind : 'ITEM',
    targetId,
    targetVersion: Number(record.targetVersion ?? record.target_version) || 1,
    queue,
    itemCode: asString(record.itemCode ?? record.item_code) || targetId,
    prompt: asString(record.prompt ?? record.text ?? record.stem, '—'),
    options: asArray(record.options).map((option) =>
      typeof option === 'string' ? option : asString(asRecord(option)?.label, '—'),
    ),
    ageBand: asString(record.ageBand ?? record.age_band) || undefined,
    dimension: asString(record.dimension ?? record.construct) || undefined,
    cvi: typeof record.cvi === 'number' ? record.cvi : null,
    reviewerCount: asNumber(record.reviewerCount ?? record.reviewer_count ?? record.totalReviews, 0),
    myReview: myReview
      ? {
          status: asStatus(myReview.status),
          revision: asNumber(myReview.revision, 0),
          payload: normalizePayload(myReview.payload ?? myReview),
        }
      : null,
  }
}

/** The queue endpoint has returned both a flat list and a per-queue map across revisions. */
export function normalizeQueue(payload: unknown): ReviewQueueEntry[] {
  const entries: ReviewQueueEntry[] = []

  const collectFlat = (value: unknown, fallbackQueue: ReviewQueueName) => {
    asArray(value).forEach((item) => {
      const entry = normalizeEntry(item, fallbackQueue)
      if (entry) entries.push(entry)
    })
  }

  const root = asRecord(payload)
  if (!root) {
    collectFlat(payload, 'UNREVIEWED')
    return entries
  }

  if (Array.isArray(root.entries)) {
    collectFlat(root.entries, 'UNREVIEWED')
  } else if (Array.isArray(root.items)) {
    collectFlat(root.items, 'UNREVIEWED')
  }

  const queues = asRecord(root.queues)
  if (queues) {
    Object.entries(queues).forEach(([queueName, value]) => {
      collectFlat(value, isQueueName(queueName) ? queueName : 'UNREVIEWED')
    })
  }

  return entries
}

export interface ReviewResolution {
  targetId: string
  action: 'NEEDS_REVISION' | 'NEEDS_EVIDENCE' | 'READY_FOR_PILOT_REVIEW' | 'HOLD'
  reason: string
}

export const clinicianApi = {
  async reviewQueue(orgId: string, signal?: AbortSignal): Promise<ReviewQueueEntry[]> {
    const [questions, reviews] = await Promise.all([
      panelRequest<unknown>(CONSULTING_API.questions, { signal }),
      panelRequest<unknown>(CONSULTING_API.reviewQueue, { query: { orgId }, signal }),
    ])
    const byCode = new Map(normalizeQueue(reviews).map((review) => [`${review.targetId}:${review.targetVersion}`, review]))
    return asArray(questions).flatMap((value): ReviewQueueEntry[] => {
      const question = asRecord(value)
      const code = asString(question?.code)
      if (!question || !code) return []
      const review = byCode.get(`${code}:${asNumber(question.version, 1)}`)
      return [{
        kind: 'ITEM', targetId: code, targetVersion: asNumber(question.version, 1),
        queue: review?.queue ?? 'UNREVIEWED', itemCode: code,
        prompt: asString(question.content, '—'),
        options: asArray(question.options).map((option) => asString(asRecord(option)?.text)),
        ageBand: asNumber(question.min_age) < 12 ? 'A' : asNumber(question.min_age) < 14 ? 'B' : 'C',
        reviewStatus: asString(question.review_status, 'PENDING') as ReviewQueueEntry['reviewStatus'],
        minAge: asNumber(question.min_age, 8), maxAge: asNumber(question.max_age, 18),
        dimension: Object.keys(asRecord(question.dimensions) ?? {})[0],
        cvi: review?.cvi, reviewerCount: review?.reviewerCount,
        myReview: review?.myReview ?? null,
      }]
    })
  },

  async saveReview(
    kind: ReviewKind,
    targetId: string,
    body: ReviewSaveRequest,
  ): Promise<ReviewSaveResponse> {
    const payload = await panelRequest<unknown>(CONSULTING_API.review(kind, targetId), {
      method: 'PUT',
      body: {
        orgId: body.orgId,
        targetVersion: String(body.targetVersion), status: body.status,
        expectedRevision: body.revision || undefined,
        relevance: body.payload.relevance,
        outOfExpertise: body.payload.outOfScope,
        deleteRecommended: body.payload.suggestedAction === 'DROP',
        suggestedAction: body.payload.suggestedAction,
        notes: body.payload.suggestedAction === 'NEEDS_REVISION' ? body.payload.note.trim() : '',
      },
    })
    const record = asRecord(payload) ?? {}
    return {
      id: asString(record.id) || undefined,
      status: asStatus(record.status ?? body.status),
      revision: asNumber(record.revision, body.revision + 1),
    }
  },

  async resolve(body: ReviewResolution): Promise<void> {
    await panelRequest<unknown>(CONSULTING_API.resolutions, { method: 'POST', body })
  },

  async familyContext(
    sessionId: string,
    signal?: AbortSignal,
  ): Promise<FamilyContextResponse | null> {
    const payload = await panelRequest<unknown>(CONSULTING_API.familyContext(sessionId), {
      signal,
      allowMissing: true,
    })
    const record = asRecord(payload)
    if (!record) return null
    const answers = asRecord(record.answers) ?? {}
    return {
      sessionId: asString(record.sessionId ?? record.session_id, sessionId),
      formVersion: asString(record.formVersion ?? record.form_version, 'P01-P10'),
      versionNo: asNumber(record.versionNo ?? record.version_no, 1),
      answers: Object.fromEntries(
        Object.entries(answers).map(([code, value]) => [code, asString(value)]),
      ) as FamilyContextAnswers,
    }
  },

  async saveFamilyContext(sessionId: string, answers: FamilyContextAnswers): Promise<void> {
    await panelRequest<unknown>(CONSULTING_API.familyContext(sessionId), {
      method: 'PUT',
      body: {
        formVersion: 'P01-P10',
        answers,
        answersJson: answers,
      },
    })
  },

  async sessionQuality(
    sessionId: string,
    signal?: AbortSignal,
  ): Promise<SessionQualityPayload | null> {
    const payload = await panelRequest<unknown>(CONSULTING_API.sessionQuality(sessionId), {
      signal,
      allowMissing: true,
    })
    const record = asRecord(payload)
    if (!record) return null
    const selfReport =
      asRecord(record.selfReport ?? record.self_report ?? record.selfReportJson) ?? {}
    const disposition = record.disposition
    return {
      selfReport: Object.fromEntries(
        Object.entries(selfReport).map(([code, value]) => [
          code,
          value === 'YES' || value === 'SOMETIMES' || value === 'NO'
            ? (value as ChildCheckAnswer)
            : 'SOMETIMES',
        ]),
      ),
      observerEvents: asArray(record.observerEvents ?? record.observer_events).filter(
        (event): event is string => typeof event === 'string',
      ),
      reasonCodes: asArray(record.reasonCodes ?? record.reason_codes).filter(
        (code): code is string => typeof code === 'string',
      ),
      disposition:
        disposition === 'INTERPRETABLE' ||
        disposition === 'CAUTION' ||
        disposition === 'INSUFFICIENT'
          ? (disposition as SessionDisposition)
          : 'INTERPRETABLE',
    }
  },

  async saveSessionQuality(sessionId: string, body: SessionQualityPayload): Promise<void> {
    await panelRequest<unknown>(CONSULTING_API.sessionQuality(sessionId), {
      method: 'POST',
      body: {
        ...body,
        selfReportJson: body.selfReport,
        observerEventsJson: body.observerEvents,
        reasonCodesJson: body.reasonCodes,
      },
    })
  },

  async pendingReports(orgId: string, signal?: AbortSignal): Promise<PendingReport[]> {
    const payload = await panelRequest<unknown>(CONSULTING_API.pendingReports(orgId), { signal })
    const list = Array.isArray(payload)
      ? payload
      : asArray(asRecord(payload)?.reports ?? asRecord(payload)?.content)

    return list.flatMap((item) => {
      const record = asRecord(item)
      const id = asString(record?.id)
      if (!record || !id) return []
      const status = record.status
      return [
        {
          id,
          sessionId: asString(record.sessionId ?? record.session_id, '—'),
          examineePseudonymId: asString(
            record.examineePseudonymId ?? record.examinee_pseudonym_id ?? record.examineeId,
            '—',
          ),
          status:
            status === 'SIGNED_BY_CLINICIAN' || status === 'CLINICIAN_REVIEW'
              ? status
              : 'DRAFT_REVIEW_REQUIRED',
          createdAt: asString(record.createdAt ?? record.created_at) || undefined,
          summary: asString(record.summary ?? record.deterministicSummary) || undefined,
        },
      ]
    })
  },

  async signReport(reportId: string, body: ReportSignRequest): Promise<void> {
    await panelRequest<unknown>(CONSULTING_API.signReport(reportId), { method: 'POST', body })
  },
}
