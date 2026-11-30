import { createBrowserRouter, createMemoryRouter, type RouteObject } from 'react-router'
import { AdminDashboardPage } from '@/features/admin'
import { AssessmentPage, SelectionLabPage } from '@/features/assessment'
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from '@/features/auth'
import { ParentReportListPage, ParentReportPage } from '@/features/parent'
import { ClinicianWorkspacePage } from '@/features/clinician'
import { ProfilePage } from '@/features/profile'
import { RootView } from './root-view'
import { NotFoundView } from './not-found-view'

export const appRoutes: RouteObject[] = [
  {
    path: '/',
    element: <RootView />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/register',
    element: <RegisterPage />,
  },
  {
    path: '/forgot-password',
    element: <ForgotPasswordPage />,
  },
  {
    path: '/reset-password',
    element: <ResetPasswordPage />,
  },
  {
    path: '/parent/reports',
    element: <ParentReportListPage />,
  },
  {
    path: '/parent/reports/:reportId',
    element: <ParentReportPage />,
  },
  {
    path: '/profile',
    element: <ProfilePage />,
  },
  {
    path: '/admin',
    element: <AdminDashboardPage />,
  },
  {
    path: '/clinician',
    element: <ClinicianWorkspacePage />,
  },
  {
    path: '/assessment',
    element: <AssessmentPage />,
  },
  {
    path: '/assessment/selection-lab',
    element: <SelectionLabPage />,
  },
  {
    path: '*',
    element: <NotFoundView />,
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
