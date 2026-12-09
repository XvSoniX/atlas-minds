import { useEffect, useState } from 'react'
import { GlassPanel } from '@/components/atlas/GlassPanel'
import { request } from '@/features/business/api'
import { fa } from './format'
import type { ExplorationBundle } from '../types/report'

export function ExplorationReport({ exploration: original, sessionId }: { exploration: ExplorationBundle; sessionId?: string }) {
  const [exploration, setExploration] = useState(original)
  const [interests, setInterests] = useState<string[]>([])
  const [practiceDimensions, setPracticeDimensions] = useState<string[]>([])
  const [maxMinutes, setMaxMinutes] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selections, setSelections] = useState<Record<number, string>>({})
  const [feedback, setFeedback] = useState<Record<number, string>>({})
  useEffect(() => { setExploration(original); setInterests([]); setPracticeDimensions([]); setMaxMinutes(''); setSelections({}); setFeedback({}); setError('') }, [original])
  const updatePreview = async () => {
    if (!sessionId) return
    setLoading(true); setError('')
    try {
      const result = await request<ExplorationBundle>(`assessments/${encodeURIComponent(sessionId)}/exploration-preview`, 'POST', {
        interests, practice_dimensions: practiceDimensions, max_minutes: maxMinutes ? Number(maxMinutes) : null,
      })
      setExploration(result); setSelections({})
    } catch {
      setError('دریافت پیشنهادهای تازه ناموفق بود؛ دوباره تلاش کنید.')
    } finally { setLoading(false) }
  }
  return <div className="space-y-6">
    {sessionId && <GlassPanel className="space-y-4 p-6 sm:p-8">
      <h3 className="text-xl font-bold">تنظیم اختیاری پیشنهادها</h3>
      <p className="leading-7">در صورت تمایل علاقه‌ها و زمان موجود را انتخاب کنید. این تنظیم‌ها و خروجی جدید ذخیره نمی‌شوند و کارنامه تأییدشده را تغییر نمی‌دهند.</p>
      <fieldset className="space-y-2"><legend className="font-bold">علاقه‌ها</legend><div className="flex flex-wrap gap-3">{[
        ['game', 'بازی'], ['art', 'هنر'], ['coding', 'برنامه‌نویسی'], ['data', 'داده'], ['science', 'علوم'], ['security', 'امنیت'], ['design', 'طراحی'],
      ].map(([value, label]) => <label key={value} className="flex items-center gap-2"><input type="checkbox" checked={interests.includes(value)} onChange={event => setInterests(previous => event.target.checked ? [...previous, value] : previous.filter(item => item !== value))} />{label}</label>)}</div></fieldset>
      <fieldset className="space-y-2"><legend className="font-bold">زمینه‌های دلخواه برای تمرین</legend><div className="flex flex-wrap gap-3">{[
        ['logical_reasoning', 'استدلال منطقی'], ['algorithmic_thinking', 'تفکر الگوریتمی'], ['problem_solving', 'حل مسئله'], ['spatial_reasoning', 'استدلال فضایی'], ['computational_thinking', 'تفکر محاسباتی'],
      ].map(([value, label]) => <label key={value} className="flex items-center gap-2"><input type="checkbox" checked={practiceDimensions.includes(value)} onChange={event => setPracticeDimensions(previous => event.target.checked ? [...previous, value] : previous.filter(item => item !== value))} />{label}</label>)}</div></fieldset>
      <label className="block" htmlFor="exploration-minutes">حداکثر زمان هر فعالیت</label><select id="exploration-minutes" className="rounded-xl border border-input bg-card p-3" value={maxMinutes} onChange={event => setMaxMinutes(event.target.value)}><option value="">مشخص نیست</option><option value="10">۱۰ دقیقه</option><option value="15">۱۵ دقیقه</option><option value="20">۲۰ دقیقه</option></select>
      <button type="button" disabled={loading} onClick={updatePreview} className="rounded-xl bg-primary px-5 py-3 font-bold text-primary-foreground disabled:opacity-50">{loading ? 'در حال دریافت…' : 'نمایش پیشنهادها'}</button>
      {error && <p role="alert">{error}</p>}
    </GlassPanel>}
    <GlassPanel className="space-y-4 p-6 sm:p-8">
      <h3 className="text-xl font-bold">کاوش مسیرهای فناوری</h3>
      <p className="leading-7">این مسیرها دعوتی برای تجربه‌های تازه‌اند. علاقه و انتخاب فرزندتان در کنار مشاهده‌های این جلسه، راهنمای ادامه مسیر است.</p>
      <p className="text-sm leading-7 text-muted-foreground">{exploration.input_notice}</p>
      {exploration.pathways.length ? <div className="grid gap-4 md:grid-cols-2">{exploration.pathways.slice(0, 3).map(path => <article key={path.code} className="space-y-2 rounded-2xl border border-border/70 bg-card/50 p-5 leading-7">
        <h4 className="font-bold">{path.title}</h4><p>{path.description}</p><p><strong>دلیل پیشنهاد: </strong>{path.reason}</p>
        <p><strong>تجربه اولیه: </strong>{path.activity}</p><p><strong>زمینه‌هایی برای شناخت بیشتر: </strong>{path.unmeasured}</p>
      </article>)}</div> : <p>برای نمایش پیشنهاد متناسب با سن، سن معتبر زمان آزمون لازم است.</p>}
    </GlassPanel>
    <GlassPanel className="space-y-4 p-6 sm:p-8">
      <h3 className="text-xl font-bold">فعالیت‌های پیشنهادی برای خانواده</h3>
      <p className="leading-7">فعالیت‌ها اختیاری‌اند؛ هنگام ناراحتی یا خستگی می‌توانید آنها را متوقف کنید. انتخاب عمومی جایگزین شناخت علاقه و امکانات خانواده نیست.</p>
      {exploration.activities.length ? exploration.activities.map(activity => <article key={activity.code} className="space-y-2 rounded-2xl border border-border/70 bg-card/50 p-5 leading-7">
        <h4 className="font-bold">{activity.title}</h4><p><strong>هدف: </strong>{activity.goal} · {fa(activity.minutes)} دقیقه · {activity.difficulty}</p>
        <p><strong>وسایل و جایگزین: </strong>{activity.materials_description}</p><p><strong>روش اجرا: </strong>{activity.instructions}</p><p><strong>مثال: </strong>{activity.example}</p>
        <p><strong>پرسش برای گفت‌وگو: </strong>{activity.question}</p><p><strong>مشاهده بدون قضاوت: </strong>{activity.observe}</p>
        <p><strong>آسان‌تر: </strong>{activity.easier} <strong>چالش بیشتر: </strong>{activity.harder}</p><p><strong>ایمنی: </strong>{activity.safety}</p>
        <p className="text-sm text-muted-foreground"><strong>دلیل انتخاب: </strong>{activity.reason} {activity.confidence}</p>
      </article>) : <p>با اطلاعات موجود فعالیت متناسب با سن قابل نمایش نیست.</p>}
    </GlassPanel>
    <GlassPanel className="space-y-4 p-6 sm:p-8">
      <h3 className="text-xl font-bold">برنامه منعطف ۳۰ روزه</h3><p className="leading-7">{exploration.plan.notice}</p>
      <p className="text-sm text-muted-foreground">انتخاب‌ها و یادداشت‌های اختیاری فقط تا زمانی که این صفحه باز است باقی می‌مانند و ذخیره نمی‌شوند.</p>
      {exploration.plan.weeks.map(week => {
        const selectedCode = selections[week.week] ?? week.activity?.code ?? ''
        const selected = exploration.activities.find(activity => activity.code === selectedCode)
        return <article key={week.week} className="space-y-2 rounded-2xl border border-border/70 bg-card/50 p-5 leading-7">
        <h4 className="font-bold">هفته {fa(week.week)}: {week.goal}</h4>
        {exploration.activities.length ? <><label className="block" htmlFor={`week-choice-${week.week}`}>انتخاب یا جایگزینی فعالیت</label>
          <select id={`week-choice-${week.week}`} className="w-full rounded-xl border border-input bg-card p-3" value={selectedCode} onChange={event => setSelections(previous => ({ ...previous, [week.week]: event.target.value }))}>
            <option value="skip">این هفته فعالیتی انتخاب نمی‌کنم</option>{exploration.activities.map(activity => <option key={activity.code} value={activity.code}>{activity.title}</option>)}
          </select>
          {selected && <><p>{selected.title} · {fa(selected.minutes)} دقیقه</p><p>{selected.materials_description}</p><p><strong>پرسش: </strong>{selected.question}</p><p className="text-sm text-muted-foreground">{selected.reason}</p></>}
          <label className="block" htmlFor={`week-feedback-${week.week}`}>یادداشت اختیاری درباره تجربه</label><textarea id={`week-feedback-${week.week}`} className="w-full rounded-xl border border-input bg-card p-3" maxLength={300} value={feedback[week.week] ?? ''} onChange={event => setFeedback(previous => ({ ...previous, [week.week]: event.target.value }))} />
        </> : <p>فعالیتی برای این سن در دسترس نیست.</p>}
      </article>})}
      <p className="leading-7"><strong>گفت‌وگوی پایان ماه: </strong>{exploration.plan.reflection}</p>
      {Object.values(feedback).some(note => note.trim()) && <div className="space-y-2"><h4 className="font-bold">مرور یادداشت‌های این صفحه</h4>{exploration.plan.weeks.filter(week => feedback[week.week]?.trim()).map(week => <p key={week.week}>هفته {fa(week.week)}: {feedback[week.week]}</p>)}</div>}
    </GlassPanel>
  </div>
}
