import { GlassPanel } from '@/components/atlas/GlassPanel'
import { fa } from './format'
import type { AssessmentReport } from '../types/report'

export function FamilyRoadmap({ report }: { report: AssessmentReport }) {
  const child = report.student_name?.trim() || 'فرزند شما'
  const usable = report.quality_status === 'INTERPRETABLE'
    ? report.ability_overview.filter(item => item.evidence_count >= 3 && Number.isFinite(item.uncertainty) && item.uncertainty <= 0.75 && Number.isFinite(item.ability_score))
    : []
  const ordered = [...usable].sort((first, second) => second.ability_score - first.ability_score)
  const activity = report.exploration?.activities[0]
  const pathway = report.exploration?.pathways[0]

  return <GlassPanel className="space-y-5 p-6 sm:p-8">
    <h3 className="text-xl font-bold">نقشه راه خانواده: از شناخت تا تجربه</h3>
    <dl className="space-y-4 leading-8">
      <div><dt className="font-bold">در این جلسه چه چیزی مشاهده شد؟</dt><dd>{ordered.length ? <>در پاسخ‌های {child}، برآورد {ordered[0].dimension_name} در میان ابعادِ دارای شواهد بالاتر بود؛ این برداشت بر پایه {fa(ordered[0].evidence_count)} شاهد و با خطای مدل {fa(ordered[0].uncertainty, 2)} است. اختلاف برآوردها به‌تنهایی تفاوت قطعی توانایی‌ها را نشان نمی‌دهد.</> : <>کیفیت جلسه یا شواهد کافی نیست تا درباره توانمندی خاص {child} نتیجه‌گیری کنیم؛ جزئیات هر بُعد را با مشاور مرور کنید.</>}</dd></div>
      <div><dt className="font-bold">چه زمینه‌ای ارزش تجربه دارد؟</dt><dd>{pathway ? <>{pathway.title} یکی از گزینه‌های اختیاری برای آشنایی است. {pathway.reason} علاقه واقعی و موفقیت آینده با این آزمون مشخص نمی‌شود.</> : <>از {child} بپرسید چه موضوعی برایش جالب است و با انتخاب خودش تجربه کوچکی را امتحان کنید؛ داده کافی برای پیشنهاد متناسب با سن وجود ندارد.</>}</dd></div>
      <div><dt className="font-bold">چه چیزی ممکن است تجربه را دشوار کند؟</dt><dd>این آزمون مانع رشد یا شرایط خانه را تشخیص نمی‌دهد. برای گفت‌وگو بپرسید: «زمان، وسایل، خستگی یا نگرانی خاصی هست که تجربه را سخت کند؟» اگر خستگی یا ناراحتی وجود دارد، فعالیت را متوقف یا به زمان دیگری منتقل کنید.</dd></div>
      <div><dt className="font-bold">از فردا چگونه کمک کنیم؟</dt><dd>{activity ? <>برای شروع، «{activity.title}» را در حدود {fa(activity.minutes)} دقیقه امتحان کنید. {activity.example} </> : <>با انتخاب خود {child} یک تجربه کوتاه و کم‌هزینه را شروع کنید. </>}به جای مقایسه با دیگران یا اصرار برای پاسخ درست، درباره علاقه و روش فکر کردن گفت‌وگو کنید.</dd></div>
      <div><dt className="font-bold">در ماه آینده و بعد از آن چه کنیم؟</dt><dd>برنامه چهار هفته‌ای پایین صفحه را در صورت تمایل و با امکان جایگزینی یا توقف ببینید. پایان ماه درباره تجربه‌های دلخواه گفت‌وگو کنید؛ ادامه مسیر یا ارزیابی دوباره را با توجه به نیاز و با مشورت متخصص انتخاب کنید، نه صرفاً برای گرفتن نمره بالاتر.</dd></div>
    </dl>
    <p className="text-sm leading-7 text-muted-foreground">این گزارش تشخیص، پیش‌بینی شغل یا سنجش همه علاقه‌ها و شرایط زندگی نیست. اطمینان به شواهد هر بُعد و محدودیت‌های جلسه را در ادامه بررسی کنید.</p>
  </GlassPanel>
}
