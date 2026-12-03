import { lazy } from 'react'
import type { RouteObject } from 'react-router'
import { ROUTE_PATHS } from '@/config'
import { AdminShell } from './components/AdminShell'

const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'))
const QuestionBankPage = lazy(() => import('./pages/QuestionBankPage'))
const StudentManagementPage = lazy(() => import('./pages/StudentManagementPage'))
const SelectionLabPage = lazy(() => import('./pages/SelectionLabPage'))

/**
 * `/admin/**` slice. `AdminShell` applies `RoleGuard roles={['ADMIN']}` and the shared AppShell,
 * so every child page renders inside the same glass chrome as the rest of the app.
 */
export const adminRoutes: RouteObject[] = [
  {
    path: ROUTE_PATHS.ADMIN,
    element: <AdminShell />,
    children: [
      { index: true, element: <AdminDashboardPage /> },
      { path: 'questions', element: <QuestionBankPage /> },
      { path: 'students', element: <StudentManagementPage /> },
      { path: 'selection-lab', element: <SelectionLabPage /> },
    ],
  },
]
