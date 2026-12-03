import { Link, Outlet, useLocation } from 'react-router'
import {
  ClipboardList,
  FileSignature,
  FlaskConical,
  Home,
  LayoutDashboard,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { UserMenu } from '@/components/layout'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { ForbiddenView } from '@/components/shared'
import { RoleGuard } from '@/features/auth'
import { BRAND, ROUTE_PATHS } from '@/config'
import '@/features/clinician/styles/clinician.css'

interface ClinicianNavItem {
  label: string
  to: string
  icon: LucideIcon
  end?: boolean
}

const CLINICIAN_NAV: ClinicianNavItem[] = [
  { label: 'میز کار', to: ROUTE_PATHS.CLINICIAN, icon: LayoutDashboard, end: true },
  { label: 'داوری سؤالات', to: ROUTE_PATHS.CLINICIAN_REVIEWS, icon: ClipboardList },
  { label: 'کارنامه‌ها', to: ROUTE_PATHS.CLINICIAN_REPORTS, icon: FileSignature },
  { label: 'آزمایشگاه انتخاب سؤال', to: ROUTE_PATHS.CLINICIAN_SELECTION_LAB, icon: FlaskConical },
  { label: 'پروفایل کاربری', to: ROUTE_PATHS.PROFILE, icon: UserRound },
]

const CLINICIAN_ROLES = [
  'ADMIN',
  'COUNSELOR',
  'CLINIC_MANAGER',
  'CLINICIAN',
  'CLINIC_ADMIN',
  'PSYCHOMETRICIAN',
  'ANALYST',
  'SCHOOL_COUNSELOR',
]

/** Longest matching nav entry for the current path, used for the breadcrumb. */
function currentSection(pathname: string) {
  const match = [...CLINICIAN_NAV]
    .sort((a, b) => b.to.length - a.to.length)
    .find((item) => (item.end ? pathname === item.to : pathname.startsWith(item.to)))
  return match?.label ?? 'میزکار مشاور'
}

/**
 * Route element for `/clinician/**`: clinician role gate, then the floating-card sidebar layout
 * of the AtlasMind mentor design. Child pages render through the `<Outlet />`.
 */
export function ClinicianShell() {
  const { pathname } = useLocation()

  return (
    <RoleGuard roles={CLINICIAN_ROLES} fallback={<ForbiddenView />}>
      <div className="clinician-page" dir="rtl">
        <div className="clinician-layout">
          <AppSidebar />

          <main className="clinician-main">
            <header className="clinician-top">
              <nav className="breadcrumb" aria-label="مسیر صفحه">
                <Home aria-hidden />
                <Link to={ROUTE_PATHS.HOME}>خانه</Link>
                <span aria-hidden>/</span>
                <span>{currentSection(pathname)}</span>
              </nav>
              <div className="header-actions">
                <UserMenu />
              </div>
            </header>

            <Outlet />

            <footer className="clinician-footer">
              <span>{BRAND.NAME}</span>
              <span>{BRAND.TAGLINE}</span>
            </footer>
          </main>
        </div>
      </div>
    </RoleGuard>
  )
}
