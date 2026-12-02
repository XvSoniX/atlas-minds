import { PanelHeading } from '@/components/shared'
import { SelectionLab } from '@/features/assessment'

export default function SelectionLabPage() {
  return (
    <div className="panel-page" dir="rtl">
      <PanelHeading
        eyebrow="آزمایشگاه روان‌سنجی"
        title="آزمایشگاه انتخاب سؤال"
        description="مسیر انتخاب انطباقی را با Seed مشخص بازتولید کنید و منطق انتخاب گویه‌ها را بررسی کنید."
      />
      <SelectionLab />
    </div>
  )
}
