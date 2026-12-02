import { fetchWithSilentRefresh } from '@/features/auth'

export type AgeBand = 'A' | 'B' | 'C'
export const AGE_BAND_LABEL: Record<AgeBand, string> = {
  A: '۸ تا ۱۱ سال',
  B: '۱۱ تا ۱۴ سال',
  C: '۱۴ تا ۱۸ سال',
}

/**
 * assessment-service (VAHAB): `POST /api/v1/internal/simulations/selection-trace`
 * Restricted to `ROLE_ADMIN` / `ROLE_CLINICIAN` once VAHAB-03 lands.
 */
export const SELECTION_TRACE_PATH = '/api/v1/internal/simulations/selection-trace'

export interface SelectionTraceRequest {
  seed: string
  ageBand?: AgeBand
  count: number
}

export interface TraceStep {
  order: number
  itemCode: string
  dimension?: string
  ageBand?: string
  difficulty?: number
  discrimination?: number
  information?: number
  theta?: number
  reason?: string
}

export interface TraceSummary {
  completed?: boolean
  stepCount?: number
  finalTheta?: number
  standardError?: number
  dimensionCoverage?: Record<string, number>
  notes?: string[]
}

export interface SelectionTraceResult {
  seed: string
  steps: TraceStep[]
  summary?: TraceSummary
  /** Always kept so an unexpected backend shape is still inspectable. */
  raw: unknown
}

export class SelectionLabError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'SelectionLabError'
    this.status = status
  }
}

const num = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined

const str = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value : undefined

const record = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : undefined

const pick = (source: Record<string, unknown>, keys: string[]): unknown => {
  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null) return source[key]
  }
  return undefined
}

// The simulator payload is produced by the Python service; field names have drifted between
// revisions, so every read here is tolerant and falls back to what the UI can render.
function normalizeStep(rawStep: unknown, index: number): TraceStep {
  const step = record(rawStep) ?? {}
  const item = record(pick(step, ['item', 'question'])) ?? {}

  return {
    order: num(pick(step, ['order', 'step', 'index', 'sequence'])) ?? index + 1,
    itemCode:
      str(pick(step, ['itemCode', 'item_code', 'code', 'targetId', 'target_id'])) ??
      str(pick(item, ['code', 'itemCode', 'item_code', 'id'])) ??
      `#${index + 1}`,
    dimension:
      str(pick(step, ['dimension', 'construct', 'trait'])) ?? str(pick(item, ['dimension'])),
    ageBand:
      str(pick(step, ['ageBand', 'age_band', 'band'])) ?? str(pick(item, ['ageBand', 'age_band'])),
    difficulty: num(pick(step, ['difficulty', 'b', 'bParam', 'b_param'])),
    discrimination: num(pick(step, ['discrimination', 'a', 'aParam', 'a_param'])),
    information: num(
      pick(step, ['information', 'fisherInformation', 'fisher_information', 'info']),
    ),
    theta: num(pick(step, ['theta', 'ability', 'estimatedTheta', 'estimated_theta'])),
    reason: str(pick(step, ['reason', 'selectionReason', 'selection_reason', 'rationale'])),
  }
}

function normalizeResult(payload: unknown, fallbackSeed: string): SelectionTraceResult {
  const root = record(payload) ?? {}
  const rawSteps = pick(root, ['steps', 'trace', 'items', 'selectedItems', 'selected_items'])
  const steps = Array.isArray(rawSteps) ? rawSteps.map(normalizeStep) : []
  const rawSummary = record(pick(root, ['summary', 'result', 'statistics']))
  const coverage = rawSummary
    ? record(pick(rawSummary, ['dimensionCoverage', 'dimension_coverage']))
    : undefined

  return {
    seed: str(pick(root, ['seed'])) ?? fallbackSeed,
    steps,
    summary: rawSummary
      ? {
          completed:
            typeof rawSummary.completed === 'boolean'
              ? rawSummary.completed
              : typeof rawSummary.isCompleted === 'boolean'
                ? (rawSummary.isCompleted as boolean)
                : undefined,
          stepCount:
            num(pick(rawSummary, ['stepCount', 'step_count', 'length', 'administered'])) ??
            steps.length,
          finalTheta: num(pick(rawSummary, ['finalTheta', 'final_theta', 'theta'])),
          standardError: num(pick(rawSummary, ['standardError', 'standard_error', 'se', 'sem'])),
          dimensionCoverage: coverage
            ? (Object.fromEntries(
                Object.entries(coverage).filter(([, value]) => typeof value === 'number'),
              ) as Record<string, number>)
            : undefined,
          notes: Array.isArray(pick(rawSummary, ['notes', 'warnings']))
            ? (pick(rawSummary, ['notes', 'warnings']) as unknown[]).filter(
                (note): note is string => typeof note === 'string',
              )
            : undefined,
        }
      : undefined,
    raw: payload,
  }
}

export async function runSelectionTrace(
  request: SelectionTraceRequest,
  signal?: AbortSignal,
): Promise<SelectionTraceResult> {
  const response = await fetchWithSilentRefresh(SELECTION_TRACE_PATH, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'Accept-Language': 'fa',
    },
    body: JSON.stringify({
      seed: request.seed,
      age_band: request.ageBand ?? null,
      ageBand: request.ageBand ?? null,
      count: request.count,
      max_items: request.count,
    }),
  })

  if (!response.ok) {
    const problem = (await response.json().catch(() => ({}))) as {
      title?: string
      detail?: string
      errorCode?: string
    }
    const fallback =
      response.status === 403
        ? 'دسترسی این نقش به آزمایشگاه انتخاب سؤال مجاز نیست.'
        : response.status === 404
          ? 'سرویس شبیه‌ساز در دسترس نیست.'
          : 'اجرای شبیه‌سازی ناموفق بود.'
    throw new SelectionLabError(
      response.status,
      problem.title ?? problem.detail ?? problem.errorCode ?? fallback,
    )
  }

  const payload: unknown = await response.json().catch(() => null)
  return normalizeResult(payload, request.seed)
}
