import type { ComponentType } from 'react'
import { Link, useLocation } from 'react-router'
import {
  ChevronLeft,
  LayoutDashboard,
  LogOut,
  Settings,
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
import '@/styles/profile.css'

interface NavItem {
  label: string
  to: string
  icon: ComponentType<{ className?: string }>
  end?: boolean
  /** Extra path fragment that also counts as this item, e.g. the per-panel selection lab. */
  match?: string
}

const PERSONAL_NAV: NavItem[] = [
  { label: 'داشبورد', to: ROUTE_PATHS.HOME, icon: LayoutDashboard, end: true },
  { label: 'پروفایل من', to: ROUTE_PATHS.PROFILE, icon: UserRound, end: true },
]

const PANEL_NAV: NavItem[] = [
  { label: 'میز کار مشاور', to: ROUTE_PATHS.CLINICIAN, icon: CompanionIcon, end: true },
  { label: 'پنل مدیریت', to: ROUTE_PATHS.ADMIN, icon: BoardIcon, end: true },
  { label: 'بانک سؤالات', to: ROUTE_PATHS.ADMIN_QUESTIONS, icon: CubeIcon },
  { label: 'داوری سؤالات', to: ROUTE_PATHS.CLINICIAN_REVIEWS, icon: ChecksIcon },
  { label: 'کارنامه‌ها', to: ROUTE_PATHS.CLINICIAN_REPORTS, icon: MedalIcon },
  {
    label: 'آزمایشگاه انتخاب سؤال',
    to: ROUTE_PATHS.SELECTION_LAB,
    icon: WandIcon,
    match: 'selection-lab',
  },
]

function isItemActive(item: NavItem, pathname: string) {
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
  const { pathname } = useLocation()
  return (
    <aside className="profile-sidebar glass">
      <Link to={ROUTE_PATHS.HOME} className="profile-brand" aria-label="بازگشت به خانه">
        <Brand />
      </Link>

      <nav className="profile-menu" aria-label="منوی کاربری">
        <span className="profile-menu-group">فضای شخصی</span>
        {PERSONAL_NAV.map((item) => (
          <NavItemLink key={item.to} item={item} active={isItemActive(item, pathname)} />
        ))}
        <Link to={`${ROUTE_PATHS.PROFILE}#account-info`} className="profile-menu-item">
          <UsersRound />
          <span>اطلاعات حساب</span>
          <ChevronLeft className="menu-chevron" aria-hidden />
        </Link>
        <Link to={`${ROUTE_PATHS.PROFILE}#help`} className="profile-menu-item">
          <Settings />
          <span>تنظیمات</span>
          <ChevronLeft className="menu-chevron" aria-hidden />
        </Link>

        <span className="profile-menu-group">پنل‌ها</span>
        {PANEL_NAV.map((item) => (
          <NavItemLink key={item.to} item={item} active={isItemActive(item, pathname)} />
        ))}
      </nav>

      <div className="profile-sidebar-note">
        <span className="sidebar-note-icon">
          <Sparkles />
        </span>
        <strong>مسیر کشف توانایی‌ها</strong>
        <p>هر قدم کوچک، شروع یک پیشرفت بزرگ است.</p>
      </div>
      <Link to={ROUTE_PATHS.HOME} className="profile-logout">
        <LogOut /> بازگشت به خانه
      </Link>
    </aside>
  )
}
