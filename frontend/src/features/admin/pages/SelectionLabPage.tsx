import { PanelHeading } from '@/components/shared'
import { SelectionLab } from '@/features/assessment'

export default function SelectionLabPage() {
  return (
    <div className="panel-page" dir="rtl">
      <PanelHeading
        eyebrow="آزمایشگاه روان‌سنجی"
        title="آزمایشگاه انتخاب سؤال"
        description="اجرای مسیر انتخاب انطباقی با Seed مشخص؛ همان ابزاری که مشاوران برای بازبینی منطق انتخاب استفاده می‌کنند."
      />
      <SelectionLab />
    </div>
  )
}
