import { Link, Outlet, useLocation } from 'react-router'
import {
  BookOpenCheck,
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
import '@/features/admin/styles/admin.css'

interface AdminNavItem {
  label: string
  to: string
  icon: LucideIcon
  end?: boolean
}

const ADMIN_NAV: AdminNavItem[] = [
  { label: 'داشبورد', to: ROUTE_PATHS.ADMIN, icon: LayoutDashboard, end: true },
  { label: 'بانک سؤالات', to: ROUTE_PATHS.ADMIN_QUESTIONS, icon: BookOpenCheck },
  { label: 'مدیریت دانش‌آموزان', to: ROUTE_PATHS.ADMIN_STUDENTS, icon: UserRound },
  { label: 'آزمایشگاه انتخاب سؤال', to: ROUTE_PATHS.ADMIN_SELECTION_LAB, icon: FlaskConical },
  { label: 'پروفایل کاربری', to: ROUTE_PATHS.PROFILE, icon: UserRound },
]

/** Longest matching nav entry for the current path, used for the breadcrumb. */
function currentSection(pathname: string) {
  const match = [...ADMIN_NAV]
    .sort((a, b) => b.to.length - a.to.length)
    .find((item) => (item.end ? pathname === item.to : pathname.startsWith(item.to)))
  return match?.label ?? 'پنل مدیریت'
}

/**
 * Route element for `/admin/**`: role gate, then the floating-card sidebar layout of the
 * AtlasMind admin design. Child pages render through the `<Outlet />` in the main column.
 */
export function AdminShell() {
  const { pathname } = useLocation()

  return (
    <RoleGuard roles={['ADMIN']} fallback={<ForbiddenView />}>
      <div className="admin-shell" dir="rtl">
        <div className="admin-layout">
          <AppSidebar />

          <main className="admin-main">
            <header className="admin-top">
              <nav className="admin-crumb" aria-label="مسیر صفحه">
                <Home aria-hidden />
                <Link to={ROUTE_PATHS.HOME}>خانه</Link>
                <span aria-hidden>/</span>
                <span>{currentSection(pathname)}</span>
              </nav>
              <div className="admin-tools">
                <UserMenu />
              </div>
            </header>

            <Outlet />

            <footer className="admin-footer">
              <span>{BRAND.NAME}</span>
              <span>{BRAND.TAGLINE}</span>
            </footer>
          </main>
        </div>
      </div>
    </RoleGuard>
  )
}
