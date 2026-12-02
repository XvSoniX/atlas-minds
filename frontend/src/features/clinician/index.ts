/**
 * Public surface of the clinician workbench slice (AIDA-06).
 * `routes` is the only thing the app shell needs; everything else stays internal.
 */
export { clinicianRoutes } from './routes'
export { ClinicianShell } from './components/ClinicianShell'
export { clinicianApi, CONSULTING_API } from './api/clinicianApi'
export type {
  ItemReviewPayload,
  PendingReport,
  ReviewKind,
  ReviewQueueEntry,
  ReviewQueueName,
  ReviewStatus,
  SessionDisposition,
  SessionQualityPayload,
} from './types'
