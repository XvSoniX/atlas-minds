import { useNavigate } from 'react-router'
import { LogOut, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'

const ROLE_LABEL: Record<string, string> = {
  ADMIN: 'مدیر سامانه',
  CLINIC_MANAGER: 'مدیر کلینیک',
  SCHOOL_MANAGER: 'مدیر مدرسه',
  COUNSELOR: 'مشاور',
  CLINICIAN: 'مشاور',
  CLINIC_ADMIN: 'مدیر کلینیک',
  PSYCHOMETRICIAN: 'روان‌سنج',
  ANALYST: 'تحلیل‌گر',
  SCHOOL_COUNSELOR: 'مشاور مدرسه',
  PARENT: 'والد',
  USER: 'کاربر',
}

/** Compact identity + sign-out control for the AppShell top bar. */
export function UserMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const primaryRole = user?.roles.find((role) => role !== 'USER') ?? user?.roles[0]

  const signOut = async () => {
    await logout().catch(() => undefined)
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex items-center gap-2">
      {primaryRole && (
        <span className="panel-badge hidden sm:inline-flex" data-tone="info">
          <UserRound size={13} />
          {ROLE_LABEL[primaryRole] ?? primaryRole}
        </span>
      )}
      <Button variant="outline" size="sm" onClick={signOut} data-icon="inline-start">
        <LogOut />
        خروج
      </Button>
    </div>
  )
}
