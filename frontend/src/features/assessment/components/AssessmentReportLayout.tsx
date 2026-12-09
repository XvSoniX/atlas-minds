import type { ReactNode } from 'react'
import { ShieldCheck } from 'lucide-react'
import { AtlasBackground } from '@/components/atlas/AtlasBackground'

export function AssessmentReportLayout({
  children,
  subtitle,
  action,
  clinical = false,
}: {
  children: ReactNode
  subtitle: string
  action?: ReactNode
  clinical?: boolean
}) {
  return <div className="assessment-page relative isolate min-h-screen w-full text-foreground" dir="rtl">
    <AtlasBackground />
    <main className="mx-auto w-full max-w-[68rem] min-w-0 space-y-8 p-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-primary">
            <ShieldCheck className="h-4 w-4" />
            {clinical ? 'پنل تخصصی مشاور و ارزیابی' : 'پورتال خانواده و والدین'}
          </div>
          <h1 className="text-2xl font-bold sm:text-3xl">تحلیل کارنامه شناختی</h1>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        {action}
      </header>
      {children}
    </main>
  </div>
}
