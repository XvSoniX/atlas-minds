import type {
  AssessmentReport,
  DimensionNarrative,
  DimensionOverview,
  TechnicalAudit,
  TechnicalDimension,
  TechnicalStep,
} from '../types/assessment.types'

const LEVEL_LABELS: Record<string, string> = {
  EXEMPLARY: 'برجسته در این نشست',
  ADVANCED: 'توانمندی روشن',
  COMPETENT: 'عملکرد متعادل',
  DEVELOPING: 'در حال شکل‌گیری',
  BEGINNER: 'نیاز به پایهٔ بیشتر',
}

const DIMENSION_LENS: Record<string, string> = {
  logical_reasoning: 'کنار هم گذاشتن قاعده و نتیجه، و دیدن اینکه یک نتیجه واقعاً از مقدمه برمی‌آید یا نه',
  algorithmic_thinking: 'شکستن هدف به گام‌های مرتب، و ادامه دادن همان ترتیب تا آخر',
  problem_solving: 'امتحان کردن یک راه، دیدن جایی که راه می‌ایستد، و عوض کردن راه',
  spatial_reasoning: 'نگه داشتن یک شکل یا الگو در ذهن و جابه‌جا کردنش',
  computational_thinking: 'جدا کردن چیزی که در یک فرایند ثابت می‌ماند از چیزی که فقط ظاهرش عوض می‌شود',
}

export interface ReportReading {
  narratives: DimensionNarrative[]
  audit: TechnicalAudit
}

export function resolveReportReading(report: AssessmentReport): ReportReading {
  if (report.technical_audit && report.dimension_narratives && report.dimension_narratives.length > 0) {
    return { narratives: report.dimension_narratives, audit: report.technical_audit }
  }
  return deriveReportReading(report)
}

function deriveReportReading(report: AssessmentReport): ReportReading {
  const ranked = [...report.ability_overview].sort((left, right) => right.ability_score - left.ability_score)
  const leader = ranked[0]
  const runner = ranked[1]
  const claimAllowed = canClaim(leader, runner, report.quality_status)
  const narratives = report.ability_overview.map((item) => narrativeFor(item, ranked))
  const audit: TechnicalAudit = {
    method_summary:
      'کارنامه قاعده‌محور است. جملهٔ توانمندی فقط وقتی ساخته می‌شود که برآورد بُعد بالا، خطای آن کوچک، تعداد گویهٔ مؤثرش کافی، و کران پایین بازه‌اش بالاتر از برآورد بُعد بعدی باشد.',
    session_steps: sessionSteps(report),
    dimensions: ranked.map((item) => technicalDimension(item, ranked)),
    ranking_explanation: rankingExplanation(leader, runner, claimAllowed, report.quality_status),
    claim_allowed: claimAllowed,
    claim_title: claimTitle(leader, claimAllowed),
    caveats: [
      'مقایسه فقط میان پنج بُعد همین نشست است، نه میان این دانش‌آموز و همسالان.',
      'بازهٔ پهن یعنی شواهد هنوز کم است؛ در آن حالت اختلاف عددها استعداد نامیده نمی‌شود.',
      'این متن برچسب توانایی، پیش‌بینی تحصیل، یا جایگزین گفتگوی مشاور نیست.',
    ],
  }
  return { narratives, audit }
}

function canClaim(
  leader: DimensionOverview | undefined,
  runner: DimensionOverview | undefined,
  qualityStatus: string,
): boolean {
  if (qualityStatus !== 'INTERPRETABLE' || !leader || !runner) return false
  return (
    leader.ability_score >= 0.5 &&
    leader.evidence_count >= 3 &&
    leader.uncertainty <= 0.75 &&
    leader.confidence_interval_low >= 0 &&
    leader.confidence_interval_low > runner.ability_score
  )
}

function narrativeFor(item: DimensionOverview, ranked: DimensionOverview[]): DimensionNarrative {
  const place = ranked.findIndex((candidate) => candidate.dimension_code === item.dimension_code)
  const level = LEVEL_LABELS[item.interpretation_level] ?? item.interpretation_level
  const lens = DIMENSION_LENS[item.dimension_code] ?? 'عملکرد مشاهده‌شده در گویه‌های مرتبط با این بُعد'
  return {
    dimension_code: item.dimension_code,
    dimension_name: item.dimension_name,
    interpretation_level: item.interpretation_level,
    level_label: level,
    lens,
    family_reading: `در ${item.dimension_name} برآورد توانایی ${signed(item.ability_score)} است و بازهٔ محتمل از ${signed(item.confidence_interval_low)} تا ${signed(item.confidence_interval_high)} قرار دارد. این خوانش با ${item.evidence_count} گویهٔ مؤثر ساخته شده و سطح آن «${level}» است. منظور از این بُعد: ${lens}.`,
    relative_note: relativeNote(item, place, ranked.length),
  }
}

function technicalDimension(item: DimensionOverview, ranked: DimensionOverview[]): TechnicalDimension {
  const place = ranked.findIndex((candidate) => candidate.dimension_code === item.dimension_code)
  const width = (item.confidence_interval_high - item.confidence_interval_low).toFixed(2)
  const steps: TechnicalStep[] = [
    { step: 'توانایی', detail: `θ = ${signed(item.ability_score)} روی مقیاس مدل.` },
    { step: 'خطای استاندارد', detail: `SE = ${item.uncertainty}. پهنای بازهٔ ۹۵ درصد حدود ${width} واحد است.` },
    {
      step: 'بازهٔ ۹۵ درصد',
      detail: `[${signed(item.confidence_interval_low)} ، ${signed(item.confidence_interval_high)}] = θ ± 1.96 × SE، محدود به بازهٔ منفی ۳ تا مثبت ۳.`,
    },
    { step: 'شواهد', detail: `${item.evidence_count} گویهٔ مؤثر. زیر ۳ گویه، حکم توانمندی صادر نمی‌شود.` },
    {
      step: 'رتبهٔ مدل',
      detail: `${item.percentile_rank} از ۱۰۰ روی منحنی نرمال همین مقیاس. معنی‌اش جایگاه جمعیت مدرسه نیست.`,
    },
    { step: 'جایگاه داخل پروفایل', detail: `رتبهٔ ${place + 1} از ${ranked.length} بعد از مرتب کردن توانایی‌ها از زیاد به کم.` },
  ]
  return {
    dimension_code: item.dimension_code,
    dimension_name: item.dimension_name,
    ability_score: item.ability_score,
    uncertainty: item.uncertainty,
    confidence_interval_low: item.confidence_interval_low,
    confidence_interval_high: item.confidence_interval_high,
    percentile_rank: item.percentile_rank,
    evidence_count: item.evidence_count,
    steps,
    verdict: relativeNote(item, place, ranked.length),
  }
}

function relativeNote(item: DimensionOverview, place: number, total: number): string {
  if (item.evidence_count < 3 || item.uncertainty > 0.75) {
    return `جای این بُعد در پروفایل ${place + 1} از ${total} است، ولی خطا هنوز پهن است و همین جایگاه را استعداد پایدار نمی‌نامیم.`
  }
  if (place === 0) return 'این بُعد بالاترین برآورد را در پروفایل همین نشست دارد.'
  if (place === total - 1) return 'این بُعد پایین‌ترین برآورد را در پروفایل همین نشست دارد و اولویت تمرین است.'
  return `این بُعد در میانهٔ پروفایل است؛ جایگاه ${place + 1} از ${total}.`
}

function sessionSteps(report: AssessmentReport): TechnicalStep[] {
  return [
    {
      step: 'حجم شواهد نشست',
      detail: `${report.total_answered_questions} پاسخ در ${Math.round(report.total_duration_seconds)} ثانیه ثبت شد.`,
    },
    {
      step: 'خطا و بازه',
      detail: `میانگین خطای استاندارد ${report.confidence_audit.average_uncertainty} است. بازهٔ ۹۵ درصد هر بُعد برابر است با توانایی ± 1.96 برابر خطای همان بُعد.`,
    },
    {
      step: 'رتبهٔ مدل',
      detail: 'رتبهٔ مدل جای توانایی را روی منحنی نرمال استاندارد همین مقیاس نشان می‌دهد و هنجار مدرسه نیست.',
    },
  ]
}

function claimTitle(leader: DimensionOverview | undefined, claimAllowed: boolean): string {
  if (!leader) return 'شواهد برای مقایسهٔ ابعاد کافی نیست'
  if (claimAllowed) return `توانمندی نسبی این نشست در ${leader.dimension_name}`
  return `تمایل عددی در ${leader.dimension_name}، بدون حکم توانمندی پایدار`
}

function rankingExplanation(
  leader: DimensionOverview | undefined,
  runner: DimensionOverview | undefined,
  claimAllowed: boolean,
  qualityStatus: string,
): string {
  if (!leader || !runner) return 'بدون دست‌کم دو بُعد، جملهٔ توانمندی ساخته نمی‌شود.'
  const checks = `بالاترین بُعد «${leader.dimension_name}» با θ = ${signed(leader.ability_score)}، SE = ${leader.uncertainty}، کران پایین ${signed(leader.confidence_interval_low)} و ${leader.evidence_count} گویه است. بُعد بعدی «${runner.dimension_name}» θ = ${signed(runner.ability_score)} دارد.`
  if (claimAllowed) {
    return `${checks} هر چهار شرط برقرار است: توانایی حداقل مثبت ۰٫۵، حداقل ۳ گویه، خطای حداکثر ۰٫۷۵، و کران پایین بازه هم نامنفی است و هم از توانایی بُعد بعدی بالاتر است.`
  }
  const failed: string[] = []
  if (qualityStatus !== 'INTERPRETABLE') failed.push(`کیفیت نشست «${qualityStatus}» است`)
  if (leader.ability_score < 0.5) failed.push('توانایی به مثبت ۰٫۵ نرسیده')
  if (leader.evidence_count < 3) failed.push('گویهٔ مؤثر کمتر از ۳ است')
  if (leader.uncertainty > 0.75) failed.push('خطا از ۰٫۷۵ بزرگ‌تر است')
  if (leader.confidence_interval_low < 0) failed.push('کران پایین بازه هنوز منفی است')
  if (leader.confidence_interval_low <= runner.ability_score) {
    failed.push('کران پایین از توانایی بُعد بعدی بالاتر نیست')
  }
  return `${checks} حکم توانمندی صادر نشد چون ${failed.join('؛ ')}.`
}

const COMFORT_WORDS: Record<string, string> = {
  EXEMPLARY: 'خیلی روان',
  ADVANCED: 'روان',
  COMPETENT: 'متعادل',
  DEVELOPING: 'نیاز به تمرین',
  BEGINNER: 'تازه در حال شکل‌گیری',
}

const USUAL_PATHS: Record<string, string[]> = {
  logical_reasoning: [
    'پژوهش و دنبال کردن دلیل یک موضوع تا آخر',
    'تحلیل داده و پیدا کردن قاعدهٔ پشت عددها',
    'حقوق و بررسی اینکه یک ادعا واقعاً از مدرک برمی‌آید یا نه',
    'طراحی قانون و مرحله‌های یک بازی یا یک پروژه',
  ],
  algorithmic_thinking: [
    'برنامه‌نویسی و نوشتن دستور یک کار به ترتیب',
    'مهندسی فرایند و مرتب کردن گام‌های تولید',
    'طراحی مراحل یک کار طوری که هر بار همان نتیجه را بدهد',
    'ساخت بازی و مشخص کردن قانون هر حرکت',
  ],
  problem_solving: [
    'عیب‌یابی چیزی که درست کار نمی‌کند',
    'مهندسی و عوض کردن راه وقتی مسیر اول می‌ایستد',
    'پشتیبانی و رساندن یک مسئله به یک راه‌حل قابل اجرا',
    'طراحی راه‌حل برای یک مشکل واقعی، نه فقط حفظ یک جواب',
  ],
  spatial_reasoning: [
    'معماری و تصور فضا قبل از ساخته شدن',
    'طراحی، نقشه و جابه‌جا کردن شکل در ذهن',
    'انیمیشن و دیدن اینکه یک تصویر بعد از چرخش چه شکلی می‌شود',
    'بازی‌های ساختنی و کارهایی که باید قطعه را در جای درست دید',
  ],
  computational_thinking: [
    'علوم کامپیوتر و جدا کردن اصل یک سیستم از ظاهرش',
    'رباتیک و گفتن اینکه ماشین کدام بخش کار را تکرار کند',
    'سازمان‌دهی اطلاعات و پیدا کردن الگوی ثابت',
    'تحلیل سیستم و دیدن اینکه با عوض شدن یک جزء، بقیه چه می‌شود',
  ],
}

export interface FamilyPortrait {
  story: string
  focusName: string
  claimAllowed: boolean
  usualLead: string
  usualPaths: string[]
  usualNote: string
}

export function comfortWord(level: string): string {
  return COMFORT_WORDS[level] ?? 'متعادل'
}

export function familyPortrait(report: AssessmentReport, reading: ReportReading): FamilyPortrait {
  const ranked = [...report.ability_overview].sort((left, right) => right.ability_score - left.ability_score)
  const leader = ranked[0]
  const lowest = ranked[ranked.length - 1]
  const focusCode = leader?.dimension_code ?? 'logical_reasoning'
  const focusName = leader?.dimension_name ?? 'این بُعد'
  const claimAllowed = reading.audit.claim_allowed
  const story = !leader
    ? 'برای این نشست هنوز تصویری از پنج بخش کار ساخته نشده است.'
    : claimAllowed
      ? `در این آزمون، «${focusName}» جایی بود که هم روان‌تر پیش رفت و هم این تفاوت با بقیهٔ بخش‌ها اتفاقی به نظر نمی‌رسد. «${lowest?.dimension_name ?? 'بخش دیگر'}» بیشتر از بقیه جا برای تمرین دارد.`
      : `در این آزمون «${focusName}» از بقیه کمی جلوتر دیده شد، ولی شواهد هنوز آن‌قدر محکم نیست که آن را استعداد پایدار بنامیم. «${lowest?.dimension_name ?? 'بخش دیگر'}» اولویت تمرین است.`
  return {
    story,
    focusName,
    claimAllowed,
    usualLead: claimAllowed
      ? 'افراد با این استعداد، معمولاً'
      : 'اگر این تفاوت بعدها پایدار بماند، افراد با این الگو معمولاً',
    usualPaths: USUAL_PATHS[focusCode] ?? [],
    usualNote: 'این فهرست شغل تعیین‌شده برای فرزند شما نیست. فقط کارهایی را نشان می‌دهد که این جور فکر کردن در آن‌ها به کار می‌آید.',
  }
}

export function signed(value: number): string {
  const rounded = Math.round(value * 100) / 100
  return rounded > 0 ? `+${rounded.toFixed(2)}` : rounded.toFixed(2)
}

export function abilityRatio(score: number): number {
  return Math.min(1, Math.max(0.04, (score + 3) / 6))
}
