import * as React from 'react'
import { Link, useLocation } from 'react-router'
import {
  LayoutDashboard,
  BrainCircuit,
  TestTube,
  BookOpen,
  Users,
  FileBarChart,
  Settings,
  Bell,
  Search,
  Sparkles,
  GraduationCap,
  LogIn,
  LogOut,
  UserCheck,
  Shield,
  ClipboardCheck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { cn } from '@/lib/utils'

export interface AppShellProps {
  children?: React.ReactNode
  rightPanel?: React.ReactNode
  title?: string
  showSearch?: boolean
}

interface NavItem {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  badge?: string | number
  exact?: boolean
  adminOnly?: boolean
  requiredRoles?: string[]
}

const mainNavItems: NavItem[] = [
  { label: 'میز کار و داشبورد', href: '/', icon: LayoutDashboard, exact: true },
  { label: 'پرونده و پروفایل دانش‌آموز', href: '/profile', icon: UserCheck },
  { label: 'پنل مدیریت ارشد', href: '/admin', icon: Shield, adminOnly: true },
  {
    label: 'میزکار مشاور و روان‌سنجی',
    href: '/clinician',
    icon: ClipboardCheck,
    requiredRoles: ['CLINICIAN', 'CLINIC_ADMIN', 'PSYCHOMETRICIAN', 'ROLE_ADMIN'],
  },
  { label: 'آزمون انطباقی شناختی', href: '/assessment', icon: BrainCircuit },
  {
    label: 'آزمایشگاه انتخاب سؤال',
    href: '/assessment/selection-lab',
    icon: TestTube,
    badge: 'MFI',
  },
  { label: 'مسیرهای مهارتی IT', href: '/#skills', icon: BookOpen },
  { label: 'دانش‌آموزان و رده‌ها', href: '/#students', icon: Users },
  { label: 'کارنامه‌ها و گزارش‌ها', href: '/#reports', icon: FileBarChart },
]

export function AppShell({
  children,
  rightPanel,
  title = 'میز کار استعدادسنجی IT',
  showSearch = true,
}: AppShellProps) {
  const location = useLocation()
  const { user, isAuthenticated, logout } = useAuth()

  return (
    <div className="flex min-h-screen bg-surface-canvas text-foreground">
      {/* 1. Sidebar (ستون منوی راست در RTL) */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-l border-border-subtle bg-card p-4 lg:flex">
        <div className="flex flex-col gap-6">
          {/* Logo / Brand Header */}
          <div className="flex items-center gap-3 px-2 py-1">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-brand text-brand-foreground shadow-sm shadow-brand/20">
              <GraduationCap className="size-6" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 font-bold tracking-tight text-foreground">
                <span>AtlasMinds</span>
                <span className="rounded-full bg-brand-subtle px-1.5 py-0.5 text-[10px] font-semibold text-brand">
                  سنجش
                </span>
              </div>
              <p className="text-xs text-muted-foreground">استعدادسنجی و ارزیابی شناختی</p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex flex-col gap-1">
            {mainNavItems
              .filter((item) => {
                if (item.adminOnly && !user?.roles?.includes('ROLE_ADMIN')) return false
                if (
                  item.requiredRoles &&
                  !item.requiredRoles.some((role) => user?.roles?.includes(role))
                ) {
                  return false
                }
                return true
              })
              .map((item) => {
                const isActive = item.exact
                  ? location.pathname === item.href
                  : location.pathname.startsWith(item.href) && item.href !== '/'

                const Icon = item.icon

                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    className={cn(
                      'group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150',
                      isActive
                        ? 'bg-brand text-brand-foreground shadow-sm shadow-brand/25'
                        : 'text-muted-foreground hover:bg-brand-subtle hover:text-brand',
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <Icon
                        className={cn(
                          'size-4.5 shrink-0 transition-colors',
                          isActive
                            ? 'text-brand-foreground'
                            : 'text-muted-foreground group-hover:text-brand',
                        )}
                      />
                      <span>{item.label}</span>
                    </div>
                    {item.badge && (
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-xs font-semibold',
                          isActive
                            ? 'bg-brand-foreground/20 text-brand-foreground'
                            : 'bg-brand-subtle text-brand',
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                )
              })}
          </nav>
        </div>

        {/* Bottom Banner Card (دعوت / ارتقا) */}
        <div className="flex flex-col gap-3">
          <div className="relative overflow-hidden rounded-2xl border border-brand-200 bg-linear-to-b from-brand-50 to-brand-100/50 p-4 text-center dark:border-brand-800/40 dark:from-brand-950/40 dark:to-card">
            <div className="mx-auto mb-2 flex size-9 items-center justify-center rounded-xl bg-brand text-brand-foreground shadow-sm">
              <Sparkles className="size-4.5" />
            </div>
            <h4 className="text-xs font-semibold text-foreground">مدل تحلیلی 3PL IRT</h4>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              سنجش ۵ بعدی هوش محاسباتی با دقت روان‌سنجی بالا
            </p>
            <Button
              asChild
              size="sm"
              variant="default"
              className="mt-3 w-full rounded-xl text-xs shadow-none"
            >
              <Link to="/assessment">آغاز آزمون انطباقی</Link>
            </Button>
          </div>

          <div className="flex items-center justify-between border-t border-border-subtle pt-3 text-xs text-muted-foreground">
            <Link
              to="/#settings"
              className="flex items-center gap-2 hover:text-foreground transition-colors"
            >
              <Settings className="size-4" />
              <span>تنظیمات</span>
            </Link>
            <span className="text-[11px]">نسخه ۱.۰</span>
          </div>
        </div>
      </aside>

      {/* 2. Main Content Center Feed */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-border-subtle bg-card/80 px-6 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <h1 className="text-lg font-bold tracking-tight text-foreground">{title}</h1>
            {showSearch && (
              <div className="relative hidden md:block">
                <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="جستجو در آزمون‌ها، مهارت‌ها و دانش‌آموزان..."
                  className="h-9 w-64 rounded-full border border-border-subtle bg-surface-subtle pr-9 pl-4 text-xs text-foreground placeholder:text-muted-foreground focus:border-brand focus:bg-background focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon-sm"
              className="rounded-full border-border-subtle text-muted-foreground hover:text-foreground"
              aria-label="اعلان‌ها"
            >
              <Bell className="size-4" />
            </Button>

            {/* Quick Profile Summary / Auth Actions on Header */}
            {isAuthenticated && user ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2.5 rounded-full border border-border-subtle bg-surface-subtle p-1 pr-3">
                  <span className="text-xs font-medium text-foreground">{user.identifier}</span>
                  <div className="flex size-7 items-center justify-center rounded-full bg-brand/10 font-bold text-xs text-brand">
                    {user.identifier.slice(0, 2).toUpperCase()}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => void logout()}
                  title="خروج از حساب"
                  className="text-muted-foreground hover:text-destructive"
                >
                  <LogOut className="size-4" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="rounded-xl border-border-subtle text-xs"
                >
                  <Link to="/login">
                    <LogIn className="size-3.5" />
                    <span>ورود</span>
                  </Link>
                </Button>
                <Button asChild size="sm" variant="default" className="rounded-xl text-xs">
                  <Link to="/register">ثبت‌نام</Link>
                </Button>
              </div>
            )}
          </div>
        </header>

        {/* Scrollable Center Canvas */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          <div className="mx-auto max-w-[76rem] space-y-6">{children}</div>
        </main>
      </div>

      {/* 3. Contextual Right-Panel (در RTL سمت چپ قرار می‌گیرد) */}
      {rightPanel && (
        <aside className="sticky top-0 hidden h-screen w-80 shrink-0 overflow-y-auto border-r border-border-subtle bg-card p-6 xl:block">
          {rightPanel}
        </aside>
      )}
    </div>
  )
}
