import { createBrowserRouter, createMemoryRouter, Navigate, type RouteObject } from 'react-router'
import { RootLayout } from './root-layout'
import { RootView } from './root-view'
import { NotFoundView } from './not-found-view'
import { ForbiddenView } from '@/components/shared'
import { LandingView } from '@/features/landing/landing-view'
import { AssessmentTestPage } from '@/features/assessment/pages/AssessmentTestPage'
import { AssessmentReportPage, AssessmentReportDemoPage } from '@/features/assessment/pages/AssessmentReportPage'
import { SelectionLabRoute } from '@/features/assessment'
import { ProfileView } from '@/features/profile/profile-view'
import { ROUTE_PATHS } from '@/config'
import { authRoutes } from '@/features/auth'
import { adminRoutes } from '@/features/admin'
import { clinicianRoutes } from '@/features/clinician'
import { ProtectedRoute } from '@/features/auth/guards'
import WorkspacePage from '@/features/business/WorkspacePage'

export const appRoutes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      ...authRoutes,
      { path: '/workspace', element: <ProtectedRoute><WorkspacePage /></ProtectedRoute> },
      { path: ROUTE_PATHS.PROFILE, element: <ProtectedRoute><ProfileView /></ProtectedRoute> },
      { path: ROUTE_PATHS.ASSESSMENT, element: <AssessmentTestPage /> },
      { path: ROUTE_PATHS.ASSESSMENT_REPORT, element: <AssessmentReportPage /> },
      { path: ROUTE_PATHS.SELECTION_LAB, element: <SelectionLabRoute /> },
      { path: ROUTE_PATHS.FORBIDDEN, element: <ForbiddenView /> },
      ...adminRoutes,
      ...clinicianRoutes,
      {
        path: '/',
        element: <LandingView />,
      },
      {
        path: '/home',
        element: <Navigate to="/" replace />,
      },
      {
        // Internal harness that renders the shadcn/ui primitives. Not linked from the UI.
        path: '/dev/ui',
        element: <RootView />,
      },
      {
        path: '/dev/atlas',
        element: <AssessmentReportDemoPage />,
      },
      {
        path: '*',
        element: <NotFoundView />,
      },
    ],
  },
]

export interface CreateRouterOptions {
  initialEntries?: string[]
}

/**
 * Creates a React Router instance.
 * Automatically selects MemoryRouter in non-browser/SSR environments or when initialEntries are specified,
 * and BrowserRouter in the client.
 */
export function createAppRouter(routes: RouteObject[] = appRoutes, options?: CreateRouterOptions) {
  if (typeof window === 'undefined' || options?.initialEntries) {
    return createMemoryRouter(routes, {
      initialEntries: options?.initialEntries ?? ['/'],
    })
  }
  return createBrowserRouter(routes)
}

let defaultRouterInstance: ReturnType<typeof createAppRouter> | null = null

export function getDefaultRouter() {
  if (!defaultRouterInstance) {
    defaultRouterInstance = createAppRouter()
  }
  return defaultRouterInstance
}

export function resetDefaultRouter(): void {
  defaultRouterInstance = null
}
