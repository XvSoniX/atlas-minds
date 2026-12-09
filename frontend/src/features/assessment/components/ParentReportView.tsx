import { useState } from 'react'
import { BookOpen, Briefcase, ChevronDown, Compass, Lightbulb, MessageSquareHeart, Sparkles, Target, TrendingUp } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { GlassPanel } from '@/components/atlas/GlassPanel'
import { fa } from './format'
import { SessionQualityBanner, type SessionQuality } from './SessionQualityBanner'
import { ClinicalErrorBandChart, DimensionBars, ReportRadar } from './ReportCharts'
import { ReportMethodology } from './ReportMethodology'
import { ExplorationReport } from './ExplorationReport'
import { FamilyRoadmap } from './FamilyRoadmap'
import { ClinicReferral } from './ClinicReferral'
import type { AssessmentReport, ParentExploration } from '../types/report'

const activityExamples: Record<string, string> = {
  'الگوهای رنگی': 'مثلاً قرمز، آبی، قرمز، آبی بچینید؛ از کودک بپرسید رنگ بعدی چیست و چرا. سپس جای نقش‌ها را عوض کنید.',
  'دسته‌بندی رازآلود': 'مثلاً قاشق، کلید و سکه را کنار هم بگذارید چون فلزی‌اند؛ کودک می‌تواند یک دسته تازه بر اساس شکل بسازد.',
  'نقشه کاردستی': 'مثلاً اول کاغذ را تا کنید، سپس روی آن نقاشی بکشید و در پایان برچسب بچسبانید؛ پیش از شروع ترتیب را با هم مرور کنید.',
  'راهنمای گنج': 'مثلاً بگویید سه قدم جلو برو، کنار مبل بایست و زیر کوسن را نگاه کن؛ بعد کودک برای شما دستور بسازد.',
  'برج پایدار': 'مثلاً سه لیوان را روی هم بچینید؛ اگر افتادند، دو لیوان را پایین و یکی را روی آن‌ها قرار دهید و تفاوت را ببینید.',
  'چند راه برای یک مسئله': 'مثلاً برای رساندن یک اسباب‌بازی به آن سوی میز، هل دادن، بلند کردن یا ساخت مسیر کاغذی را پیشنهاد کنید.',
  'پازل چرخان': 'مثلاً یک مثلث کاغذی ببرید و نشان دهید با چرخاندن آن چطور گوشه‌هایش با یک جای خالی هماهنگ می‌شوند.',
  'سازه از زاویه دیگر': 'مثلاً دو مکعب روی هم و یک مکعب کنارشان بگذارید؛ از روبه‌رو و از کنار نگاه کنید و آنچه دیده می‌شود بکشید.',
  'دسته‌بندی وسایل': 'مثلاً دکمه‌های بزرگ و کوچک را جدا کنید؛ بار بعد همان دکمه‌ها را بر اساس رنگ دسته‌بندی کنید.',
  'بخش‌های یک کار': 'مثلاً آماده کردن میز را به آوردن بشقاب، گذاشتن قاشق و چیدن دستمال تقسیم کنید و هر بخش را نقاشی کنید.',
}

function asQuality(status: string): SessionQuality {
  if (status === 'INTERPRETABLE' || status === 'CAUTION') return status
  return 'INSUFFICIENT'
}

function SectionTitle({ icon: Icon, title }: { icon: LucideIcon; title: string }) {
  return <div className="flex items-center gap-3">
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden="true" /></span>
    <h3 className="text-lg font-bold sm:text-xl">{title}</h3>
  </div>
}

function ExplorationSection({ title, items, empty, basis }: { title: string; items: ParentExploration[]; empty: string; basis?: string }) {
  return <GlassPanel className="space-y-4 p-6 sm:p-8">
    <SectionTitle icon={title.includes('شغلی') ? Briefcase : Compass} title={title} />
    <p className="text-sm leading-7 text-muted-foreground">این‌ها فرصت‌هایی برای آشنایی و تجربه‌اند؛ علاقه و انتخاب فرزندتان راهنمای ادامه مسیر است.</p>
    {items.length ? <div className="grid gap-3 md:grid-cols-2">{items.map((item) => <article key={item.title} className="space-y-2 rounded-2xl border border-border/70 bg-card/50 p-4 leading-7">
      <h4 className="font-bold">{item.title}</h4><p><strong>چرا برای آشنایی پیشنهاد شده؟ </strong>{basis && `${basis} `}{item.connection} این ارتباط تنها به یکی از مهارت‌های کاربردی مربوط است و شایستگی در این حوزه را ثابت نمی‌کند.</p><p className="text-sm text-muted-foreground"><strong>پیشنهاد تجربه برای خانواده: </strong>{item.try_it}</p>
    </article>)}</div> : <p className="leading-7">{empty}</p>}
  </GlassPanel>
}

export function ParentReportView({ report, previewBanner = false, canRefer = false }: { report: AssessmentReport; previewBanner?: boolean; canRefer?: boolean }) {
  const [showDetails, setShowDetails] = useState(false)
  const content = report.parent_content
  const approved = report.clinician_review_status === 'APPROVED' || report.clinician_review_status === 'SIGNED_BY_CLINICIAN'
  const date = report.completed_at ? new Date(report.completed_at).toLocaleDateString('fa-IR') : 'ثبت‌شده'
  const narratives = new Map((report.dimension_narratives ?? []).map((item) => [item.dimension_code, item]))
  const observed = (report.ability_overview ?? []).filter((item) => item.evidence_count > 0 && Number.isFinite(item.percentile_rank))
  const chartDimensions = observed.map((item) => ({ key: item.dimension_code, label: item.dimension_name, score: item.percentile_rank }))
  const limited = report.quality_status !== 'INTERPRETABLE'
  const child = report.student_name?.trim() || 'فرزند شما'
  const leader = [...report.ability_overview].sort((first, second) => second.ability_score - first.ability_score)[0]

  return <div className="space-y-6" dir="rtl">
    {previewBanner && <div role="status" className="rounded-2xl border border-primary/30 bg-primary/10 p-4">شما در حال مشاهدهٔ <strong>نمای دقیق والد</strong> هستید.</div>}
    <GlassPanel className="space-y-4 p-6 sm:p-8">
      <div className="flex items-center gap-3"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Sparkles className="h-6 w-6" aria-hidden="true" /></span><h2 className="text-2xl font-bold text-gradient-atlas">کارنامه شناختی {child}</h2></div>
      <p className="text-sm text-muted-foreground">تاریخ تکمیل: {date}{report.school_name ? ` · ${report.school_name}` : ''}{approved ? ' · بررسی‌شده توسط مشاور' : ''}</p>
      <SessionQualityBanner quality={asQuality(report.quality_status)} />
      {report.confidence_audit.overall_confidence === 'PRELIMINARY' && <p className="leading-7 text-muted-foreground">این تصویر مقدماتی را در کنار تجربه‌های روزمره و گفت‌وگو با مشاور مرور کنید.</p>}
      <p className="leading-7">این کارنامه تصویری از پاسخ‌های فرزند شما در این جلسه است؛ توانایی‌ها با فرصت و تمرین تغییر می‌کنند.</p>
    </GlassPanel>

    <GlassPanel className="space-y-4 p-6 sm:p-8">
      <SectionTitle icon={BookOpen} title="این آزمون چطور کار می‌کند؟" />
      <p className="leading-8">این آزمون انطباقی است: سامانه پس از هر پاسخ، برآورد خود را به‌روز می‌کند و برای انتخاب پرسش بعدی، از جمله به سطح دشواری و میزان شناختی که از هر بُعد به دست آمده توجه می‌کند. بنابراین مسیر پرسش‌ها می‌تواند برای کودکان مختلف یکسان نباشد. نتیجه صرفاً شمارش پاسخ‌های درست نیست، بلکه برآورد مدل از پاسخ‌های همین جلسه است.</p>
      <p className="leading-8">به جای تکیه بر یک عدد کلی، پنج زاویه مکمل را بررسی می‌کنیم: پیدا کردن رابطه‌ها، چیدن مراحل، روبه‌رو شدن با مسئله، درک شکل و فضا، و جدا کردن بخش‌های مهم یک مسئله. کنار هم دیدن این ابعاد به گفت‌وگو درباره شیوه‌های مختلف فکر کردن کمک می‌کند؛ با این حال همه توانایی‌ها، علاقه‌ها و تجربه‌های کودک را پوشش نمی‌دهد.</p>
    </GlassPanel>

    <GlassPanel className="space-y-4 p-6 sm:p-8">
      <SectionTitle icon={BookOpen} title="روایت عملکرد فرزند شما در این آزمون" />
      <p className="leading-8">در این جلسه {fa(report.total_answered_questions)} پاسخ ثبت شده و مدت آن حدود {fa(Math.round(report.total_duration_seconds / 60))} دقیقه بوده است. {limited ? 'کیفیت یا مقدار شواهد این جلسه برای نتیجه‌گیری مطمئن محدود است؛ اعداد و توضیحات را تنها نشانه‌های اولیه بدانید و درباره ادامه ارزیابی با مشاور گفت‌وگو کنید.' : 'کیفیت کلی جلسه امکان بررسی نتایج را فراهم می‌کند، اما میزان شواهد هر بُعد را باید جداگانه دید.'}</p>
      {content?.narrative?.length ? content.narrative.map((paragraph, index) => <p className="leading-8" key={index}>{paragraph}</p>) : <><p className="leading-8">{content?.summary ?? 'برای این کارنامه، توضیحات ثبت‌شده هر بُعد و تحلیل تخصصی را در کنار هم بررسی کنید.'}</p>{report.ability_overview.map((item) => {
        const dimension = content?.dimensions.find((entry) => entry.dimension_code === item.dimension_code)
        const usable = !limited && item.evidence_count >= 3 && item.uncertainty <= 0.75
        return <p className="leading-8" key={item.dimension_code}><strong>{item.dimension_name}: </strong>{usable ? (dimension?.observation ?? narratives.get(item.dimension_code)?.family_reading ?? 'برای تفسیر این بُعد به جزئیات تحلیل تخصصی مراجعه کنید.') : 'شواهد این بُعد یا کیفیت جلسه برای تفسیر دقیق کافی نیست؛ از روی این نتیجه به‌تنهایی نمی‌توان درباره توانایی کودک قضاوت کرد.'} <span className="text-sm text-muted-foreground">({fa(item.evidence_count)} شاهد ثبت‌شده)</span></p>
      })}</>}
      <p className="leading-8 text-muted-foreground">این روایت از داده‌های ثبت‌شده ساخته شده است؛ آزمون مسیر فکر کردن، انگیزه یا تجربه‌های بیرون از جلسه را مستقیماً مشاهده نمی‌کند. تفاوت عددها به‌تنهایی اثبات تفاوت توانایی‌ها نیست.</p>
    </GlassPanel>

    <FamilyRoadmap report={report} />

    {chartDimensions.length > 0 && <GlassPanel className="space-y-4 p-6 sm:p-8">
      <SectionTitle icon={TrendingUp} title="نمای تصویری نتیجه پنج بُعد" />
      <p className="leading-7 text-muted-foreground">اعداد، جایگاه برآورد روی مقیاس ۰ تا ۱۰۰ مدل هستند؛ درصد پاسخ درست یا رتبه در میان همسالان نیستند. {limited ? 'به‌دلیل محدودیت کیفیت یا شواهد، نمودار فقط تصویری مقدماتی است و برای نتیجه‌گیری قطعی مناسب نیست.' : 'برای سنجش اطمینان و تعداد شواهد، تحلیل تخصصی را هم ببینید.'}</p>
      <div className="grid gap-6 md:grid-cols-2 md:items-center">{chartDimensions.length >= 3 && <ReportRadar dimensions={chartDimensions} />}<DimensionBars dimensions={chartDimensions} /></div>
      {chartDimensions.length < report.ability_overview.length && <p className="text-sm text-muted-foreground">ابعاد بدون شاهد در نمودار نمایش داده نمی‌شوند.</p>}
      <h4 className="font-bold">پوشش شواهد هر بُعد</h4><p className="text-sm leading-7 text-muted-foreground">طول هر میله نسبت به بیشترین تعداد شاهد همین جلسه است. یک پاسخ ممکن است در چند بُعد سهم داشته باشد؛ تعداد شواهد، تعداد پاسخ درست نیست.</p>
      <div className="space-y-3">{report.ability_overview.map((item) => <div key={item.dimension_code}><div className="flex justify-between gap-2 text-sm"><span>{item.dimension_name}</span><span>{fa(item.evidence_count)} شاهد</span></div><div className="mt-1 h-3 rounded-full bg-muted"><div className="h-full rounded-full bg-primary/70" style={{width: `${Math.max(0, item.evidence_count) / Math.max(1, ...report.ability_overview.map((entry) => entry.evidence_count)) * 100}%`}} /></div></div>)}</div>
      <p className="text-sm leading-7 text-muted-foreground">تعداد بیشتر به‌تنهایی دقت یا توانایی بالاتر را ثابت نمی‌کند؛ کیفیت و اطلاعات گویه‌ها نیز مهم‌اند.</p>
    </GlassPanel>}

    <GlassPanel className="space-y-5 p-6 sm:p-8">
      <SectionTitle icon={TrendingUp} title="توانمندی‌ها و فرصت‌های رشد" />
      <div><h4 className="font-bold">آنچه در این جلسه روشن‌تر بود</h4>
        {content?.strengths.length ? <ul className="mt-2 list-disc space-y-2 pr-5">{content.strengths.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="mt-2 leading-7">شواهد این جلسه برای معرفی یک بُعد برجسته کافی نیست.</p>}
      </div>
      <div><h4 className="font-bold">فرصت‌هایی برای تمرین</h4>
        {content?.growth_areas.length ? <ul className="mt-2 list-disc space-y-2 pr-5">{content.growth_areas.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="mt-2 leading-7">می‌توانید بدون تمرکز بر یک مهارت خاص، فعالیت‌های متنوع را امتحان کنید.</p>}
      </div>
    </GlassPanel>

    <GlassPanel className="space-y-4 p-6 sm:p-8">
      <SectionTitle icon={Target} title="پنج بُعد شناختی" />
      {content?.dimensions.length ? <div className="grid gap-4 md:grid-cols-2">{content.dimensions.map((item) => <article key={item.dimension_code} className="space-y-2 rounded-2xl border border-border/70 bg-card/50 p-5 leading-7">
        <h4 className="font-bold">{item.dimension_name}</h4>
        <p className="text-sm text-muted-foreground">{item.confidence}</p>
        <p><strong>این مهارت چیست؟ </strong>{item.explanation}</p>
        <p><strong>شواهد ثبت‌شده: </strong>{fa(report.ability_overview.find((entry) => entry.dimension_code === item.dimension_code)?.evidence_count ?? 0)}</p>
        <p><strong>یک مثال روزمره: </strong>{item.daily_example}.</p>
      </article>)}</div> : <div className="grid gap-4 md:grid-cols-2">{report.ability_overview.map((item) => <article key={item.dimension_code} className="rounded-xl border border-border/70 p-4">
        <h4 className="font-bold">{item.dimension_name}</h4><p className="mt-2 leading-7">{narratives.get(item.dimension_code)?.lens ?? 'جزئیات این بُعد در تحلیل تخصصی آمده است.'}</p>
      </article>)}</div>}
    </GlassPanel>

    {!report.exploration && <GlassPanel className="space-y-4 p-6 sm:p-8">
      <SectionTitle icon={Lightbulb} title="پیشنهادهای عملی برای خانه" />
      <p className="text-sm leading-7 text-muted-foreground">برای ابعادی که شواهد کافی دارند، انتخاب بازی به سطح برآورد و تعداد شواهد بستگی دارد. اگر شواهد کم باشد، پیشنهاد اختصاصی صادر نمی‌شود. بازی‌ها متناسب با سن و با نظارت بزرگسال انجام شوند.</p>
      {content?.activities.length ? content.activities.map((item) => <article key={`${item.dimension_code}-${item.title}`} className="space-y-2 rounded-2xl border border-border/70 bg-card/50 p-5 leading-7">
        <h4 className="font-bold">{item.title}</h4><p className="text-sm text-muted-foreground">{item.materials} · {item.duration}</p>
        <p><strong>چطور بازی کنیم؟ </strong>{item.instructions}</p><p><strong>یک مثال: </strong>{activityExamples[item.title] ?? 'ابتدا یک بار خودتان بازی را انجام دهید و سپس به کودک فرصت دهید روش خودش را امتحان کند.'}</p><p><strong>به چه توجه کنیم؟ </strong>{item.observe}</p>
      </article>) : <p className="leading-7">برای شناخت علاقه‌ها می‌توانید با انتخاب فرزندتان بازی‌ها و فعالیت‌های متنوع را بدون فشار امتحان کنید.</p>}
      <p className="text-sm text-muted-foreground">فعالیت‌ها فرصت تجربه و مشاهده‌اند و نتیجه یا بهبود مشخصی را تضمین نمی‌کنند.</p>
    </GlassPanel>}

    {report.exploration ? <ExplorationReport exploration={report.exploration} sessionId={!previewBanner && !report.assessment_session_id.startsWith('sample-') ? report.assessment_session_id : undefined} /> : <ExplorationSection title="چند مسیر شغلی برای آشنایی در آینده" items={content?.careers ?? []} basis={leader && content?.careers.length ? `در این جلسه ${leader.dimension_name} با ${fa(leader.evidence_count)} شاهد واجد شرایط معرفی نسبی بوده است.` : undefined} empty="برای پیشنهاد مسیرهای مرتبط، هنوز شواهد کافی نداریم. علاقه‌ها و تجربه‌های فرزندتان نیز مهم‌اند." />}
    <ExplorationSection title="دنیای علاقه‌ها و استعدادهای فراتر از شغل" items={[
      { title: 'موسیقی و ریتم', connection: 'کودک می‌تواند در موسیقی مستعد باشد، اما این آزمون شنوایی، ریتم یا استعداد موسیقی را نمی‌سنجد و درباره آن نتیجه نمی‌دهد.', try_it: 'دو ضربه آرام و یک ضربه بلند بزنید؛ از کودک بخواهید تکرار کند و سپس ریتم خودش را بسازد. علاقه و لذت او را مشاهده کنید.' },
      { title: 'نقاشی و هنرهای تجسمی', connection: 'کودک می‌تواند به طراحی یا رنگ علاقه و استعداد داشته باشد؛ نمرات شناختی به‌تنهایی چنین استعدادی را اثبات یا رد نمی‌کنند.', try_it: 'کاغذ و چند رنگ فراهم کنید و بگذارید بدون الگو، یک منظره یا داستان دلخواه بسازد.' },
      { title: 'ساختنی و کاردستی', connection: 'ساختن فرصتی برای تجربه شکل و مواد است؛ علاقه یا مهارت عملی با یک آزمون شناختی مشخص نمی‌شود.', try_it: 'با کاغذ و چسب یک خانه خیالی بسازید و درباره انتخاب شکل‌ها از او بپرسید.' },
      { title: 'قصه‌گویی و نمایش', connection: 'قصه و نمایش فرصت بیان ایده و هیجان فراهم می‌کنند، اما این آزمون استعداد بازیگری یا نویسندگی را اندازه نمی‌گیرد.', try_it: 'هر نفر یک جمله به قصه اضافه کند و کودک برای شخصیت‌ها صدای دلخواهش را انتخاب کند.' },
      ...(content?.interests ?? []),
    ]} empty="" />

    {approved && report.clinician_notes?.trim() && <GlassPanel className="space-y-3 p-6 sm:p-8">
      <SectionTitle icon={MessageSquareHeart} title="پیام مشاور برای شما" />
      {report.reviewed_at && <p className="text-sm text-muted-foreground">تاریخ تأیید: {new Date(report.reviewed_at).toLocaleDateString('fa-IR')}</p>}
      <p className="whitespace-pre-wrap leading-8">{report.clinician_notes}</p>
    </GlassPanel>}

    <GlassPanel className="space-y-4 p-6 sm:p-8">
      <button type="button" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 py-3 font-bold text-primary-foreground shadow-sm transition hover:opacity-90" aria-expanded={showDetails} aria-controls="parent-technical-details" onClick={() => setShowDetails(!showDetails)}>
        <BookOpen className="h-4 w-4" aria-hidden="true" />
        {showDetails ? 'بستن تحلیل تخصصی' : 'مشاهده تحلیل تخصصی'}
        <ChevronDown className={`h-4 w-4 transition-transform ${showDetails ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {showDetails && <div id="parent-technical-details" className="space-y-4">
        <h3 className="text-xl font-bold">تحلیل تخصصی این جلسه</h3>
        <p className="leading-7">این اعداد برآورد مدل برای همین جلسه‌اند. بازه گسترده‌تر یعنی عدم‌قطعیت بیشتر؛ اختلاف دو عدد به‌تنهایی برای معرفی توانمندی غالب کافی نیست. این مقیاس مقایسه با همسالان نیست.</p>
        <p>تعداد پاسخ‌ها: {fa(report.total_answered_questions)} · مدت جلسه: {fa(Math.round(report.total_duration_seconds))} ثانیه</p>
        {report.quality_reasons?.map((reason) => <p key={reason}>{reason}</p>)}
        <p>{content?.selection_explanation ?? 'این کارنامه با نسخه پیشین تحلیل تهیه شده است.'}</p>
        <ReportMethodology />
        <ClinicalErrorBandChart dimensions={report.ability_overview.filter((item) => item.evidence_count > 0).map((item) => ({ key: item.dimension_code, label: item.dimension_name, theta: item.ability_score, ciLow: item.confidence_interval_low, ciHigh: item.confidence_interval_high, se: item.uncertainty, evidence: item.evidence_count }))} />
        <div className="grid gap-3 md:grid-cols-2">{report.ability_overview.map((item) => <article key={item.dimension_code} className="rounded-xl border border-border/70 p-4 text-sm">
          <h4 className="mb-3 font-bold">{item.dimension_name}</h4>
          <dl className="grid grid-cols-2 gap-3">
            <div><dt>امتیاز مدل</dt><dd dir="ltr" className="text-right">{fa(item.ability_score, 2)}</dd></div>
            <div><dt>خطا</dt><dd dir="ltr" className="text-right">{fa(item.uncertainty, 2)}</dd></div>
            <div><dt>بازه ۹۵٪ مدل</dt><dd dir="ltr" className="text-right">{fa(item.confidence_interval_low, 2)} – {fa(item.confidence_interval_high, 2)}</dd></div>
            <div><dt>تعداد شواهد</dt><dd>{fa(item.evidence_count)}</dd></div>
          </dl>
        </article>)}</div>
        <p className="text-sm leading-7 text-muted-foreground">{report.confidence_audit.limitations_notice}</p>
      </div>}
    </GlassPanel>
    {canRefer && <ClinicReferral sessionId={report.assessment_session_id} />}
  </div>
}
