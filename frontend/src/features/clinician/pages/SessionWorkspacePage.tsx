import { Link, useParams } from 'react-router'
import { ArrowLeft, FileSignature } from 'lucide-react'
import { PanelCard, PanelHeading } from '@/components/shared'
import { ROUTE_PATHS } from '@/config'
import { FamilyContextForm } from '../components/FamilyContextForm'
import { SessionQualityPanel } from '../components/SessionQualityPanel'

export default function SessionWorkspacePage() {
  const { sessionId } = useParams<{ sessionId: string }>()

  if (!sessionId) {
    return (
      <div className="panel-page" dir="rtl">
        <PanelCard>
          <p role="alert" className="text-destructive">
            شناسهٔ نشست در آدرس پیدا نشد.
          </p>
        </PanelCard>
      </div>
    )
  }

  return (
    <div className="panel-page" dir="rtl">
      <PanelHeading
        eyebrow="context & کیفیت نشست"
        title="کارگاه نشست"
        description="فرم زمینهٔ خانواده و کیفیت نشست را پیش از تفسیر کارنامه تکمیل کنید."
        actions={
          <Link to={ROUTE_PATHS.CLINICIAN_REPORTS} className="panel-badge" data-tone="info">
            <FileSignature size={13} />
            بازگشت به کارنامه‌ها
            <ArrowLeft size={13} />
          </Link>
        }
      />

      <p className="panel-note" dir="ltr">
        session: {sessionId}
      </p>

      <div className="panel-split">
        <PanelCard className="panel-split-aside">
          <SessionQualityPanel key={sessionId} sessionId={sessionId} />
        </PanelCard>
        <PanelCard className="panel-split-main">
          <FamilyContextForm key={sessionId} sessionId={sessionId} />
        </PanelCard>
      </div>
    </div>
  )
}
