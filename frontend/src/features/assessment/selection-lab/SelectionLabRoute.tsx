import { GlassBackdrop } from '@/components/layout'
import { ForbiddenView, PanelHeading } from '@/components/shared'
import { RoleGuard } from '@/features/auth'
import SelectionLab from './SelectionLab'

/**
 * `/assessment/selection-lab` — the original home of the simulator, now restricted to the roles
 * that may read item parameters (AIDA-04B / AIDA-05).
 */
export function SelectionLabRoute() {
  return (
    <RoleGuard
      roles={['ADMIN', 'CLINICIAN', 'CLINIC_ADMIN', 'PSYCHOMETRICIAN', 'ANALYST']}
      fallback={<ForbiddenView />}
    >
      <GlassBackdrop shapes>
        <div className="mx-auto w-full max-w-[76rem] p-4 py-10">
          <div className="panel-page" dir="rtl">
            <PanelHeading
              eyebrow="ADMIN / CLINICIAN"
              title="آزمایشگاه انتخاب سؤال"
              description="این مسیر تنها برای نقش‌های مدیریتی و بالینی در دسترس است."
            />
            <SelectionLab />
          </div>
        </div>
      </GlassBackdrop>
    </RoleGuard>
  )
}
