import { useState } from 'react'
import { Link } from 'react-router'
import { ShieldAlert, Shield, UserCheck, FileText, TestTube, Sparkles } from 'lucide-react'
import { AppShell } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { ProtectedRoute, RoleGuard } from '@/features/auth'
import { QuestionBankPanel } from './question-bank-panel'
import { RoleManagementView } from './role-management-view'
import { UserRoleAssignment } from './user-role-assignment'
import { AuditLogViewer } from './audit-log-viewer'

type TabKey = 'roles' | 'assignments' | 'audit' | 'questions'

export function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('roles')

  return (
    <ProtectedRoute redirectTo="/login">
      <RoleGuard
        allowedRoles={['ROLE_ADMIN']}
        fallback={
          <AppShell title="دسترسی غیرمجاز">
            <Card className="mx-auto max-w-[36rem] rounded-3xl border-destructive/20 bg-card p-6 text-center shadow-sm">
              <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
                <ShieldAlert className="size-6" />
              </div>
              <CardTitle className="text-base font-bold text-foreground">
                دسترسی به این بخش نیازمند مجوز مدیر سامانه (ROLE_ADMIN) است
              </CardTitle>
              <CardDescription className="mt-1.5 text-xs text-muted-foreground">
                حساب کاربری فعلی شما مجوز ورود به پنل مدیریت کلان را ندارد.
              </CardDescription>
              <div className="mt-5">
                <Button asChild size="sm" className="rounded-xl">
                  <Link to="/">بازگشت به صفحه اصلی</Link>
                </Button>
              </div>
            </Card>
          </AppShell>
        }
      >
        <AppShell title="پنل مدیریت ارشد سامانه (Admin Dashboard)" rightPanel={<AdminQuickTools />}>
          <div className="space-y-6">
            {/* Header Banner */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-brand-200/80 bg-linear-to-l from-brand-50 via-white to-brand-100/40 p-6 shadow-sm dark:border-brand-900/50 dark:from-brand-950/40 dark:via-card dark:to-card">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-brand text-brand-foreground shadow-xs">
                    <Sparkles className="size-4" />
                  </span>
                  <span className="text-xs font-semibold text-brand">
                    مرکز عملیات و امنیت پلتفرم
                  </span>
                </div>
                <h2 className="text-lg font-bold text-foreground">
                  مدیریت دسترسی‌ها، نقش‌ها و حسابرسی
                </h2>
                <p className="text-xs text-muted-foreground">
                  پیکربندی استانداردهای دسترسی بر مبنای قرارداد Admin Service و Auth Service
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="rounded-xl border-border-subtle bg-card text-xs"
                >
                  <Link to="/assessment/selection-lab" className="flex items-center gap-1.5">
                    <TestTube className="size-3.5 text-brand" />
                    <span>آزمایشگاه انتخاب سؤال (MFI)</span>
                  </Link>
                </Button>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-border-subtle pb-3">
              <Button
                variant={activeTab === 'roles' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setActiveTab('roles')}
                className="rounded-xl text-xs gap-1.5"
              >
                <Shield className="size-3.5" />
                <span>مدیریت نقش‌های سیستمی</span>
              </Button>

              <Button
                variant={activeTab === 'assignments' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setActiveTab('assignments')}
                className="rounded-xl text-xs gap-1.5"
              >
                <UserCheck className="size-3.5" />
                <span>تخصیص نقش به کاربران</span>
              </Button>

              <Button
                variant={activeTab === 'audit' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setActiveTab('audit')}
                className="rounded-xl text-xs gap-1.5"
              >
                <FileText className="size-3.5" />
                <span>لاگ‌های حسابرسی و امنیت</span>
              </Button>

              <Button
                variant={activeTab === 'questions' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setActiveTab('questions')}
                className="rounded-xl text-xs gap-1.5"
              >
                <FileText className="size-3.5" />
                <span>بانک سؤال</span>
              </Button>
            </div>

            {/* Tab Views */}
            {activeTab === 'roles' && <RoleManagementView />}
            {activeTab === 'assignments' && <UserRoleAssignment />}
            {activeTab === 'audit' && <AuditLogViewer />}
            {activeTab === 'questions' && <QuestionBankPanel />}
          </div>
        </AppShell>
      </RoleGuard>
    </ProtectedRoute>
  )
}

function AdminQuickTools() {
  return (
    <div className="space-y-6 text-xs">
      <div>
        <h4 className="font-bold text-foreground">ابزارهای تخصصی ادمین</h4>
        <p className="mt-1 text-muted-foreground leading-relaxed">
          دسترسی به شبیه‌سازها و ماژول‌های روان‌سنجی در فاز اول
        </p>
      </div>

      <div className="rounded-2xl border border-border-subtle bg-surface-subtle p-4 space-y-3">
        <div className="flex items-center gap-2 font-semibold text-foreground">
          <TestTube className="size-4 text-brand" />
          <span>آزمایشگاه ردیابی CAT/MFI</span>
        </div>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          تحلیل انتخاب گویه‌ها بر اساس اطلاع فیشر و مدل ریاضی ۳PL بدون نیاز به داوطلب واقعی.
        </p>
        <Button asChild size="xs" className="w-full rounded-xl">
          <Link to="/assessment/selection-lab">ورود به آزمایشگاه</Link>
        </Button>
      </div>

      <div className="rounded-2xl border border-border-subtle bg-surface-subtle p-4 space-y-2">
        <span className="font-semibold text-foreground">وضعیت میکروسرویس‌ها</span>
        <ul className="space-y-1 text-[11px] text-muted-foreground">
          <li>• Auth Service: پورت ۸۰۸۱ (فعال)</li>
          <li>• Admin Service: پورت ۸۰۸۳ (متصل)</li>
          <li>• User Service: پورت ۸۰۸۲ (متصل)</li>
          <li>• Assessment Engine: پورت ۸۰۰۰ (فعال)</li>
        </ul>
      </div>
    </div>
  )
}
