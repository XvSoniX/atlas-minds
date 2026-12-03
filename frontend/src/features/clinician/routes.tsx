import { lazy } from 'react'
import type { RouteObject } from 'react-router'
import { ROUTE_PATHS } from '@/config'
import { ClinicianShell } from './components/ClinicianShell'

const ClinicianHomePage = lazy(() => import('./pages/ClinicianHomePage'))
const ReviewQueuePage = lazy(() => import('./pages/ReviewQueuePage'))
const SessionWorkspacePage = lazy(() => import('./pages/SessionWorkspacePage'))
const ReportSigningPage = lazy(() => import('./pages/ReportSigningPage'))
const SelectionLabPage = lazy(() => import('./pages/SelectionLabPage'))

/**
 * `/clinician/**` slice (AIDA-06). `ClinicianShell` gates the clinician roles and wraps every
 * page in the shared AppShell, so the workbench matches the rest of the app.
 */
export const clinicianRoutes: RouteObject[] = [
  {
    path: ROUTE_PATHS.CLINICIAN,
    element: <ClinicianShell />,
    children: [
      { index: true, element: <ClinicianHomePage /> },
      { path: 'reviews', element: <ReviewQueuePage /> },
      { path: 'reviews/:kind/:targetId', element: <ReviewQueuePage /> },
      { path: 'reports', element: <ReportSigningPage /> },
      { path: 'sessions/:sessionId', element: <SessionWorkspacePage /> },
      { path: 'selection-lab', element: <SelectionLabPage /> },
    ],
  },
]
