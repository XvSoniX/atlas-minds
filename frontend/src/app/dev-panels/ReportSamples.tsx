import { useState } from 'react'
import { GlassPanel } from '@/components/atlas/GlassPanel'
import { AssessmentReportLayout } from '@/features/assessment/components/AssessmentReportLayout'
import { ParentReportView } from '@/features/assessment/components/ParentReportView'
import { CounselorReportView } from '@/features/assessment/components/CounselorReportView'
import type { AssessmentReport } from '@/features/assessment/types/report'
import sampleData from './report-samples-phase3.json'

const samples = sampleData as { key: string; title: string; report: AssessmentReport }[]

export default function ReportSamples() {
  const parameters = new URLSearchParams(window.location.search)
  const [selected, setSelected] = useState(parameters.get('profile') ?? samples[0].key)
  const [mobile, setMobile] = useState(false)
  const [view, setView] = useState(parameters.get('view') === 'counselor' ? 'counselor' : 'parent')
  const sample = samples.find((item) => item.key === selected) ?? samples[0]
  const isFrame = parameters.get('frame') === '1'

  return <AssessmentReportLayout subtitle={isFrame ? sample.title : 'پیش‌نمایش کارنامه والد با داده‌های نمونه'}>
    {!isFrame && <GlassPanel className="w-full space-y-4 p-6 sm:p-8">
      <div className="space-y-2">
        <h2 className="text-xl font-bold">نمونه‌های کارنامه برای بازبینی</h2>
        <p className="text-sm leading-7 text-muted-foreground">این {samples.length.toLocaleString('fa-IR')} نمونه ساختگی با موتور کارنامه تولید شده‌اند و به دانش‌آموزی تعلق ندارند. تأیید و یادداشت در نمای نمونه ذخیره نمی‌شود.</p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label htmlFor="sample-profile" className="flex w-full flex-col gap-2 text-sm font-medium sm:w-72">
          انتخاب پروفایل
          <select id="sample-profile" className="w-full rounded-xl border border-input bg-card px-4 py-3 text-foreground" value={sample.key} onChange={(event) => setSelected(event.target.value)}>
            <optgroup label="پروفایل‌های پایه">
              {samples.filter((item) => !item.key.startsWith('interest-') && !item.key.startsWith('tech-')).map((item) => <option key={item.key} value={item.key}>{item.title}</option>)}
            </optgroup>
            <optgroup label="علاقه‌های غیرشغلی">
              {samples.filter((item) => item.key.startsWith('interest-')).map((item) => <option key={item.key} value={item.key}>{item.title}</option>)}
            </optgroup>
            <optgroup label="مسیرهای فناوری">
              {samples.filter((item) => item.key.startsWith('tech-')).map((item) => <option key={item.key} value={item.key}>{item.title}</option>)}
            </optgroup>
          </select>
        </label>
        <label htmlFor="sample-view" className="flex w-full flex-col gap-2 text-sm font-medium sm:w-56">نوع کارنامه
          <select id="sample-view" className="w-full rounded-xl border border-input bg-card px-4 py-3 text-foreground" value={view} onChange={(event) => setView(event.target.value)}>
            <option value="parent">نمای والد</option><option value="counselor">نمای تخصصی مشاور</option>
          </select>
        </label>
        <button className="rounded-xl border border-primary/30 bg-card px-4 py-3 text-sm font-medium text-primary" type="button" onClick={() => setMobile(!mobile)}>
          {mobile ? 'نمای عریض' : 'نمای موبایل'}
        </button>
      </div>
    </GlassPanel>}
    {mobile && !isFrame
      ? <iframe title={`پیش‌نمایش ${sample.title}`} src={`/dev/report-samples?frame=1&profile=${sample.key}&view=${view}`} className="mx-auto block h-[1000px] max-w-full rounded-[1.75rem] border border-border bg-background shadow-lg" style={{ width: 375 }} />
      : view === 'counselor' ? <CounselorReportView key={sample.key} report={sample.report} onApprove={async () => {}} approving={false} readOnly approveError="" approveSuccess={false} /> : <ParentReportView report={sample.report} />}
  </AssessmentReportLayout>
}
