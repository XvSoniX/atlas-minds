export type ReviewKind = 'ITEM' | 'DECISION' | 'CASE'
export type ReviewStatus = 'DRAFT' | 'SUBMITTED'
export type ReviewQueueName = 'CRITICAL' | 'DISAGREEMENT' | 'REVIEWED' | 'UNREVIEWED'

export const REVIEW_QUEUE_LABEL: Record<ReviewQueueName, string> = {
  CRITICAL: 'بحرانی',
  DISAGREEMENT: 'اختلاف داوران',
  UNREVIEWED: 'بازبینی‌نشده',
  REVIEWED: 'بازبینی‌شده',
}

export const REVIEW_QUEUE_ORDER: ReviewQueueName[] = [
  'CRITICAL',
  'DISAGREEMENT',
  'UNREVIEWED',
  'REVIEWED',
]

export type RelevanceScore = 1 | 2 | 3 | 4

export const RELEVANCE_LABEL: Record<RelevanceScore, string> = {
  1: 'بی‌ارتباط',
  2: 'ارتباط ضعیف',
  3: 'مرتبط',
  4: 'کاملاً مرتبط',
}

export type SuggestedAction =
  'KEEP' | 'NEEDS_REVISION' | 'NEEDS_EVIDENCE' | 'READY_FOR_PILOT_REVIEW' | 'HOLD' | 'DROP'

export const ACTION_LABEL: Record<SuggestedAction, string> = {
  KEEP: 'حفظ گویه',
  NEEDS_REVISION: 'نیازمند بازنگری',
  NEEDS_EVIDENCE: 'نیازمند شواهد بیشتر',
  READY_FOR_PILOT_REVIEW: 'آمادهٔ پایلوت',
  HOLD: 'متوقف تا تصمیم بعدی',
  DROP: 'حذف گویه',
}

export interface ItemReviewPayload {
  relevance: RelevanceScore
  suggestedAction: SuggestedAction
  note: string
  /** Reviewer marked the item as outside their expertise → excluded from the CVI denominator. */
  outOfScope: boolean
}

export const EMPTY_ITEM_REVIEW: ItemReviewPayload = {
  relevance: 3,
  suggestedAction: 'KEEP',
  note: '',
  outOfScope: false,
}

export interface ReviewQueueEntry {
  kind: ReviewKind
  targetId: string
  targetVersion: number
  queue: ReviewQueueName
  itemCode?: string
  prompt: string
  options: string[]
  ageBand?: string
  dimension?: string
  /** Content validity index: share of valid reviewers scoring relevance 3–4. */
  cvi?: number | null
  reviewerCount?: number
  myReview: { status: ReviewStatus; revision: number; payload: ItemReviewPayload } | null
}

export interface ReviewSaveRequest {
  targetVersion: number
  status: ReviewStatus
  revision: number
  payload: ItemReviewPayload
}

export interface ReviewSaveResponse {
  id?: string
  status: ReviewStatus
  revision: number
}

export type SessionDisposition = 'INTERPRETABLE' | 'CAUTION' | 'INSUFFICIENT'

export const DISPOSITION_LABEL: Record<SessionDisposition, string> = {
  INTERPRETABLE: 'قابل تفسیر',
  CAUTION: 'با احتیاط',
  INSUFFICIENT: 'کافی نیست',
}

export type ChildCheckAnswer = 'YES' | 'SOMETIMES' | 'NO'

export interface ChildCheckQuestion {
  code: string
  label: string
}

/** Three-option self report filled in with the child before scoring. No names, no school. */
export const CHILD_CHECK_QUESTIONS: ChildCheckQuestion[] = [
  { code: 'C01', label: 'آیا امروز احساس خوبی داشتی؟' },
  { code: 'C02', label: 'آیا سؤال‌ها را بدون کمک کسی جواب دادی؟' },
  { code: 'C03', label: 'آیا جای آرامی برای پاسخ دادن داشتی؟' },
  { code: 'C04', label: 'آیا خسته بودی؟' },
  { code: 'C05', label: 'آیا عجله داشتی یا حوصله‌ات سر رفت؟' },
]

export interface FamilyContextQuestion {
  code: string
  label: string
}

/**
 * Pre-assessment family form (P01–P10). Deliberately free of names, schools and diagnoses, and
 * every item accepts «نمی‌دانم» / «ترجیح می‌دهم پاسخ ندهم».
 */
export const FAMILY_CONTEXT_QUESTIONS: FamilyContextQuestion[] = [
  { code: 'P01', label: 'کیفیت خواب کودک در دو هفتهٔ گذشته چگونه بوده است؟' },
  { code: 'P02', label: 'خواب و اشتها نسبت به قبل تغییری کرده است؟' },
  { code: 'P03', label: 'کودک برای تمرکز روی یک کار چقدر می‌تواند ادامه دهد؟' },
  { code: 'P04', label: 'تجربهٔ کودک از انجام کارهای مدرسه‌ای چگونه توصیف می‌شود؟' },
  { code: 'P05', label: 'کودک چه مقدار فعالیت بدنی یا بازی آزاد در روز دارد؟' },
  { code: 'P06', label: 'تعامل کودک با هم‌سالان چگونه است؟' },
  { code: 'P07', label: 'در دو هفتهٔ گذشته تغییر مهمی در روال خانه رخ داده است؟' },
  { code: 'P08', label: 'کودک نگرانی یا دل‌شورهٔ مشخصی نشان می‌دهد؟' },
  { code: 'P09', label: 'مدت‌زمان استفاده از صفحه‌نمایش در روز چقدر است؟' },
  { code: 'P10', label: 'انتظار خانواده از این ارزیابی چیست؟' },
]

export const FAMILY_CONTEXT_OPTIONS = [
  { value: 'VERY_GOOD', label: 'خیلی خوب' },
  { value: 'GOOD', label: 'خوب' },
  { value: 'AVERAGE', label: 'متوسط' },
  { value: 'DIFFICULT', label: 'دشوار' },
  { value: 'DONT_KNOW', label: 'نمی‌دانم' },
  { value: 'PREFER_NOT_TO_SAY', label: 'ترجیح می‌دهم پاسخ ندهم' },
]

export type FamilyContextAnswers = Record<string, string>

export interface FamilyContextResponse {
  sessionId: string
  formVersion: string
  versionNo: number
  answers: FamilyContextAnswers
}

export interface SessionQualityPayload {
  selfReport: Record<string, ChildCheckAnswer>
  observerEvents: string[]
  disposition: SessionDisposition
  reasonCodes: string[]
}

export const OBSERVER_EVENTS = [
  { code: 'INTERRUPTION', label: 'وقفهٔ مکرر در حین آزمون' },
  { code: 'NOISE', label: 'سر و صدای محیط' },
  { code: 'RUSHED', label: 'پاسخ‌های شتاب‌زده (زیر ۱.۵ ثانیه)' },
  { code: 'GUESSING', label: 'حدس زدن آشکار' },
  { code: 'DISTRESS', label: 'نشانهٔ ناراحتی یا خستگی' },
  { code: 'ONLINE_ISSUE', label: 'اختلال ارتباط/قطعی اینترنت' },
]

export type ReportStatus = 'DRAFT_REVIEW_REQUIRED' | 'CLINICIAN_REVIEW' | 'SIGNED_BY_CLINICIAN'

export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  DRAFT_REVIEW_REQUIRED: 'نیازمند بازبینی',
  CLINICIAN_REVIEW: 'در حال بازبینی',
  SIGNED_BY_CLINICIAN: 'امضاشده',
}

export interface PendingReport {
  id: string
  sessionId: string
  examineePseudonymId: string
  status: ReportStatus
  createdAt?: string
  summary?: string
}

export interface ReportSignRequest {
  clinicianNotes: string
  editedNarrative?: string | null
}
