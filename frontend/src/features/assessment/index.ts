/**
 * Public surface of the assessment feature slice.
 * Only `SelectionLab` is consumed outside the slice (it is hosted by the admin and clinician
 * panels via `RoleGuard`); the adaptive-test screens stay internal to `features/assessment`.
 */
export { default as SelectionLab } from './selection-lab/SelectionLab'
export { SelectionLabRoute } from './selection-lab/SelectionLabRoute'
export { SessionQualityBanner } from './components/SessionQualityBanner'
export type { SessionQuality } from './components/SessionQualityBanner'
export { runSelectionTrace, SELECTION_TRACE_PATH, SelectionLabError } from './selection-lab/api'
export type {
  AgeBand as SelectionLabAgeBand,
  SelectionTraceRequest,
  SelectionTraceResult,
  TraceStep,
} from './selection-lab/api'
