import type { Choice } from '../components/QuestionStage'

export interface AssessmentQuestion {
  id: string
  prompt: string
  choices: Choice[]
}

/**
 * Sample battery for the public test screen. Twelve items, one per screen, so the report is
 * only reachable after the whole set is answered.
 */
export const ASSESSMENT_QUESTIONS: AssessmentQuestion[] = [
  {
    id: 'q1',
    prompt: 'کدام شکل ادامه‌ی الگوی بالا است؟',
    choices: [
      { id: 'a', label: 'مثلث آبی' },
      { id: 'b', label: 'دایره‌ی بنفش' },
      { id: 'c', label: 'مربع فیروزه‌ای' },
    ],
  },
  {
    id: 'q2',
    prompt: 'اگر ۳ ماشین در ۳ ساعت ۳ قطعه بسازند، ۹ ماشین در ۹ ساعت چند قطعه می‌سازند؟',
    choices: [
      { id: 'a', label: '۹ قطعه' },
      { id: 'b', label: '۲۷ قطعه' },
      { id: 'c', label: '۸۱ قطعه' },
      { id: 'd', label: '۳ قطعه' },
    ],
  },
  {
    id: 'q3',
    prompt: 'کدام عدد جای علامت سؤال می‌نشیند؟ ۲، ۶، ۱۲، ۲۰، ۳۰، ؟',
    choices: [
      { id: 'a', label: '۳۶' },
      { id: 'b', label: '۴۰' },
      { id: 'c', label: '۴۲' },
      { id: 'd', label: '۴۵' },
    ],
  },
  {
    id: 'q4',
    prompt: 'کدام گزینه با بقیه هم‌خانواده نیست؟',
    choices: [
      { id: 'a', label: 'مربع' },
      { id: 'b', label: 'مستطیل' },
      { id: 'c', label: 'دایره' },
      { id: 'd', label: 'لوزی' },
    ],
  },
  {
    id: 'q5',
    prompt: 'یک مکعب را از وسط یک بار برش می‌دهیم. حداکثر چند وجه تازه ایجاد می‌شود؟',
    choices: [
      { id: 'a', label: '۲ وجه' },
      { id: 'b', label: '۴ وجه' },
      { id: 'c', label: '۶ وجه' },
    ],
  },
  {
    id: 'q6',
    prompt: 'کدام واژه با «کتاب» رابطه‌ای مانند «نت» با «موسیقی» دارد؟',
    choices: [
      { id: 'a', label: 'قفسه' },
      { id: 'b', label: 'دانش' },
      { id: 'c', label: 'کاغذ' },
      { id: 'd', label: 'قلم' },
    ],
  },
  {
    id: 'q7',
    prompt: 'در یک ردیف، علی پنجم از چپ و چهارم از راست است. چند نفر در ردیف هستند؟',
    choices: [
      { id: 'a', label: '۷ نفر' },
      { id: 'b', label: '۸ نفر' },
      { id: 'c', label: '۹ نفر' },
    ],
  },
  {
    id: 'q8',
    prompt: 'کدام گزینه ادامه‌ی منطقی است؟ همه‌ی گل‌ها گیاه‌اند. بعضی گیاه‌ها خوراکی‌اند. پس…',
    choices: [
      { id: 'a', label: 'همه‌ی گل‌ها خوراکی‌اند' },
      { id: 'b', label: 'بعضی گل‌ها ممکن است خوراکی باشند' },
      { id: 'c', label: 'هیچ گلی خوراکی نیست' },
    ],
  },
  {
    id: 'q9',
    prompt: 'یک قطار ۹۰ متری با سرعت ۵۴ کیلومتر بر ساعت از تیر برقی می‌گذرد. چند ثانیه طول می‌کشد؟',
    choices: [
      { id: 'a', label: '۴ ثانیه' },
      { id: 'b', label: '۶ ثانیه' },
      { id: 'c', label: '۹ ثانیه' },
    ],
  },
  {
    id: 'q10',
    prompt: 'کدام گزینه تصویر آینه‌ای واژه‌ی «۱۴۰۵» است؟',
    choices: [
      { id: 'a', label: '۵۰۴۱' },
      { id: 'b', label: '۱۴۰۵' },
      { id: 'c', label: '۵۰۴۱ با ترتیب معکوس' },
    ],
  },
  {
    id: 'q11',
    prompt:
      'سه جعبه داریم: یکی سیب، یکی پرتقال، یکی مخلوط. برچسب‌ها همه غلط‌اند. با چند برداشت می‌توان مطمئن شد؟',
    choices: [
      { id: 'a', label: 'یک برداشت' },
      { id: 'b', label: 'دو برداشت' },
      { id: 'c', label: 'سه برداشت' },
    ],
  },
  {
    id: 'q12',
    prompt: 'کدام گزینه بهترین ادامه برای این الگو است؟ ● ○ ●● ○○ ●●● ○○○ …',
    choices: [
      { id: 'a', label: '●●●●' },
      { id: 'b', label: '○○○○' },
      { id: 'c', label: '●○' },
    ],
  },
]
