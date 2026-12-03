import type { ComponentType } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import {
  ChevronLeft,
  LayoutDashboard,
  LogOut,
  Sparkles,
  UserRound,
  UsersRound,
} from 'lucide-react'
import { Brand } from '@/components/brand'
import {
  BoardIcon,
  ChecksIcon,
  CompanionIcon,
  CubeIcon,
  MedalIcon,
  WandIcon,
} from '@/components/atlas/panel-icons'
import { ROUTE_PATHS } from '@/config'
import { useAuth } from '@/features/auth'
import '@/styles/profile.css'

interface NavItem {
  label: string
  to: string
  icon: ComponentType<{ className?: string }>
  end?: boolean
  /** Extra path fragment that also counts as this item, e.g. the per-panel selection lab. */
  match?: string
  roles?: string[]
}

const PERSONAL_NAV: NavItem[] = [
  { label: 'میز کار من', to: '/workspace', icon: LayoutDashboard, end: true },
  { label: 'پروفایل من', to: ROUTE_PATHS.PROFILE, icon: UserRound, end: true },
]

const PANEL_NAV: NavItem[] = [
  { label: 'بررسی درخواست‌ها', to: '/workspace#admin-review', icon: BoardIcon, roles: ['ADMIN'] },
  { label: 'مدیریت سازمان‌ها', to: '/workspace#organizations', icon: BoardIcon, roles: ['SCHOOL_MANAGER', 'CLINIC_MANAGER'] },
  { label: 'فرزندان و آزمون‌ها', to: '/workspace#children', icon: UsersRound, roles: ['PARENT'] },
  { label: 'میز کار مشاور', to: ROUTE_PATHS.CLINICIAN, icon: CompanionIcon, end: true, roles: ['COUNSELOR', 'CLINIC_MANAGER'] },
  { label: 'پنل مدیریت', to: ROUTE_PATHS.ADMIN, icon: BoardIcon, end: true, roles: ['ADMIN'] },
  { label: 'بانک سؤالات', to: ROUTE_PATHS.ADMIN_QUESTIONS, icon: CubeIcon, roles: ['ADMIN'] },
  { label: 'مدیریت دانش‌آموزان', to: ROUTE_PATHS.ADMIN_STUDENTS, icon: UsersRound, roles: ['ADMIN'] },
  { label: 'داوری سؤالات', to: ROUTE_PATHS.CLINICIAN_REVIEWS, icon: ChecksIcon, roles: ['COUNSELOR', 'CLINIC_MANAGER'] },
  { label: 'کارنامه‌ها', to: '/workspace#clinical-reports', icon: MedalIcon, roles: ['COUNSELOR', 'CLINIC_MANAGER'] },
  {
    label: 'آزمایشگاه انتخاب سؤال',
    to: ROUTE_PATHS.ADMIN_SELECTION_LAB,
    icon: WandIcon,
    roles: ['ADMIN'],
  },
  { label: 'آزمایشگاه انتخاب سؤال', to: ROUTE_PATHS.CLINICIAN_SELECTION_LAB, icon: WandIcon, roles: ['COUNSELOR', 'CLINIC_MANAGER'] },
]

export function panelNavForRoles(roles: string[]): NavItem[] {
  const activeRoles = roles.includes('ADMIN') ? ['ADMIN'] : roles
  return PANEL_NAV.filter((item) => item.roles?.some((role) => activeRoles.includes(role)))
}

function isItemActive(item: NavItem, pathname: string, hash: string) {
  if (item.to.includes('#')) return `${pathname}${hash}` === item.to
  if (item.match && pathname.includes(item.match)) return true
  if (item.end) return pathname === item.to
  return pathname === item.to || pathname.startsWith(`${item.to}/`)
}

function NavItemLink({ item, active }: { item: NavItem; active: boolean }) {
  const { label, to, icon: Icon } = item
  return (
    <Link to={to} className={active ? 'profile-menu-item active' : 'profile-menu-item'}>
      <Icon />
      <span>{label}</span>
      <ChevronLeft className="menu-chevron" aria-hidden />
    </Link>
  )
}

/**
 * The one sidebar used by every signed-in page, so the left column stays put while the
 * content on the right changes between the profile and the panels.
 */
export function AppSidebar() {
  const { pathname, hash } = useLocation()
  const navigate = useNavigate()
  const { user, logout, status } = useAuth()
  const visiblePanels = panelNavForRoles(user?.roles ?? [])
  return (
    <aside className="profile-sidebar glass">
      <Link to={ROUTE_PATHS.HOME} className="profile-brand" aria-label="بازگشت به خانه">
        <Brand />
      </Link>

      <nav className="profile-menu" aria-label="منوی کاربری">
        <span className="profile-menu-group">فضای شخصی</span>
        {PERSONAL_NAV.map((item) => (
          <NavItemLink key={item.to} item={item} active={isItemActive(item, pathname, hash)} />
        ))}
        <Link to={`${ROUTE_PATHS.PROFILE}#account-info`} className="profile-menu-item">
          <UsersRound />
          <span>اطلاعات حساب</span>
          <ChevronLeft className="menu-chevron" aria-hidden />
        </Link>

        {visiblePanels.length > 0 && <span className="profile-menu-group">پنل‌ها</span>}
        {visiblePanels.map((item) => (
          <NavItemLink key={item.to} item={item} active={isItemActive(item, pathname, hash)} />
        ))}
      </nav>

      {status === 'authenticated' ? <button type="button" className="profile-logout" onClick={() => { void logout(); navigate('/login', { replace: true }) }}><LogOut /> خروج از حساب</button> : <Link to="/login" className="profile-logout"><LogOut /> ورود به حساب</Link>}
      <div className="profile-sidebar-note">
        <span className="sidebar-note-icon">
          <Sparkles />
        </span>
        <strong>مسیر کشف توانایی‌ها</strong>
        <p>هر قدم کوچک، شروع یک پیشرفت بزرگ است.</p>
      </div>
    </aside>
  )
}
