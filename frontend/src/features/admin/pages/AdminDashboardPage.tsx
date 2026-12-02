import { Link } from 'react-router'
import {
  Activity,
  BookOpenCheck,
  ChevronLeft,
  ClipboardCheck,
  Clock3,
  FileSignature,
  Users,
} from 'lucide-react'
import { PanelCard, PanelHeading, PanelState, StatCard } from '@/components/shared'
import { ROUTE_PATHS } from '@/config'
import { adminApi } from '../api/adminApi'
import { useAsync } from '../hooks/useAsync'

const faNumber = new Intl.NumberFormat('fa-IR')

const TOOLS = [
  {
    to: ROUTE_PATHS.ADMIN_QUESTIONS,
    title: 'مدیریت بانک سؤالات',
    description: 'افزودن، ویرایش و فعال/غیرفعال‌سازی گویه‌ها',
    tone: 'purple',
  },
  {
    to: ROUTE_PATHS.ADMIN_SELECTION_LAB,
    title: 'آزمایشگاه انتخاب سؤال',
    description: 'اجرای مسیر انتخاب انطباقی با Seed مشخص',
    tone: 'teal',
  },
]

export default function AdminDashboardPage() {
  const { data, error, loading, reload } = useAsync((signal) => adminApi.overview(signal), [])

  return (
    <div className="panel-page" dir="rtl">
      <PanelHeading title="پنل مدیریت" description="مدیریت بانک سؤالات و پایش آزمون‌ها" />

      <PanelState loading={loading} error={error} onRetry={reload}>
        {data && (
          <>
            <div className="panel-stats">
              <StatCard
                label="کاربران ثبت‌نام‌شده"
                value={faNumber.format(data.totalUsers)}
                icon={Users}
                tone="purple"
              />
              <StatCard
                label="کاربران فعال"
                value={faNumber.format(data.activeUsers)}
                icon={Activity}
                tone="green"
              />
              <StatCard
                label="سؤالات بانک"
                value={faNumber.format(data.totalQuestions)}
                icon={BookOpenCheck}
                tone="blue"
              />
              <StatCard
                label="آزمون‌های اجراشده"
                value={faNumber.format(data.completedSessions)}
                icon={ClipboardCheck}
                tone="teal"
              />
              <StatCard
                label="در انتظار امضا"
                value={faNumber.format(data.pendingReports)}
                icon={FileSignature}
                tone="orange"
              />
            </div>

            <div className="admin-bottom-grid">
              <PanelCard className="activity-panel">
                <div className="panel-title">
                  <span className="panel-title-icon">
                    <Clock3 aria-hidden />
                  </span>
                  <div>
                    <h2>ابزارهای مدیریتی</h2>
                    <p>دسترسی سریع به کارهای روزمره</p>
                  </div>
                </div>
                <div className="activity-list">
                  {TOOLS.map(({ to, title, description, tone }) => (
                    <Link key={to} to={to} className="activity-item">
                      <span className={`activity-dot ${tone}`} aria-hidden />
                      <span className="activity-copy">
                        <strong>{title}</strong>
                        <em>{description}</em>
                      </span>
                      <ChevronLeft aria-hidden />
                    </Link>
                  ))}
                </div>
              </PanelCard>

              <section className="admin-panel selection-lab-card">
                <div className="lab-copy">
                  <h2>آزمایشگاه انتخاب سؤال</h2>
                  <p>تست و ارزیابی الگوریتم انتخاب سؤال تطبیقی بر اساس توانایی کاربر</p>
                  <Link to={ROUTE_PATHS.ADMIN_SELECTION_LAB} className="admin-primary-button">
                    ورود به آزمایشگاه
                  </Link>
                </div>
              </section>
            </div>
          </>
        )}
      </PanelState>

      <p className="panel-note">
        داده‌های این داشبورد از <code dir="ltr">admin-service</code> خوانده می‌شود و بانک سؤالات از{' '}
        <code dir="ltr">assessment-service</code>.
      </p>
    </div>
  )
}
