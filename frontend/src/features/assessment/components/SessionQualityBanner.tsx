export type SessionQuality = 'INTERPRETABLE' | 'CAUTION' | 'INSUFFICIENT'

const COPY: Record<SessionQuality, { title: string; body: string; tone: string }> = {
  INTERPRETABLE: {
    title: 'نتایج قابل تفسیر است',
    body: 'کیفیت کلی جلسه برای تفسیر مناسب است؛ میزان شواهد هر بُعد را جداگانه بررسی کنید.',
    tone: 'from-[var(--atlas-turquoise)]/25 to-[var(--atlas-blue)]/15 text-foreground',
  },
  CAUTION: {
    title: 'با احتیاط تفسیر شود',
    body: 'در طول آزمون نشانه‌هایی دیده شد که ممکن است دقت نتایج را کم کند.',
    tone: 'from-amber-300/30 to-[var(--atlas-purple)]/10 text-foreground',
  },
  INSUFFICIENT: {
    title: 'اطلاعات برای تفسیر کافی نیست',
    body: 'پیشنهاد می‌شود آزمون در شرایط آرام‌تر دوباره انجام شود.',
    tone: 'from-rose-300/30 to-[var(--atlas-purple)]/10 text-foreground',
  },
}

export function SessionQualityBanner({ quality }: { quality: SessionQuality }) {
  const c = COPY[quality]
  return (
    <div role="status" className={`rounded-2xl border border-white/70 bg-gradient-to-l p-4 ${c.tone}`}>
      <p className="font-semibold">{c.title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{c.body}</p>
    </div>
  )
}
