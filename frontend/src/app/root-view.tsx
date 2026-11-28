import { Link } from 'react-router'
import {
  BrainCircuit,
  TestTube,
  Sparkles,
  TrendingUp,
  CheckCircle2,
  Layers,
  Code2,
  Cpu,
} from 'lucide-react'
import { AppShell } from '@/components/shared'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

export function RootView() {
  return (
    <AppShell title="داشبورد ارزیابی و استعدادیابی IT" rightPanel={<StudentContextPanel />}>
      <div className="space-y-6">
        {/* 1. Welcome Banner Card with Accent & Character / Illustration feel */}
        <div className="relative overflow-hidden rounded-3xl border border-brand-200/80 bg-linear-to-l from-brand-50 via-white to-brand-100/40 p-6 shadow-sm md:p-8 dark:border-brand-900/50 dark:from-brand-950/40 dark:via-card dark:to-card">
          <div className="relative z-1 max-w-[36rem] space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-brand-subtle px-3 py-1 text-xs font-semibold text-brand">
              <Sparkles className="size-3.5" />
              <span>پلتفرم استعدادیابی شناختی مدارس</span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-foreground md:text-2xl">
              به سامانه ارزیابی هوش محاسباتی خوش آمدید
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              سنجش علمی پتانسیل دانش‌آموزان در حوزه‌های برنامه‌نویسی، تفکر الگوریتمی و حل مسئله بر
              پایه مدل پیشرفته 3PL IRT بدون سوگیری آزمون‌های سنتی.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button asChild size="default" className="rounded-xl shadow-sm shadow-brand/20">
                <Link to="/assessment">
                  <BrainCircuit className="size-4" />
                  <span>ورود به آزمون انطباقی</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="default"
                className="rounded-xl border-border-subtle bg-white dark:bg-card"
              >
                <Link to="/assessment/selection-lab">
                  <TestTube className="size-4" />
                  <span>آزمایشگاه انتخاب سؤال (MFI)</span>
                </Link>
              </Button>
            </div>
          </div>

          {/* Decorative background visual badge */}
          <div className="pointer-events-none absolute left-6 bottom-4 hidden items-center gap-3 opacity-90 md:flex">
            <div className="flex size-24 items-center justify-center rounded-3xl bg-brand/10 text-brand">
              <BrainCircuit className="size-14" />
            </div>
          </div>
        </div>

        {/* 2. Middle Row: Charts & Visual Performance Cards */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Performance Donut / Score Gauge */}
          <Card className="rounded-3xl border-border-subtle shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-base font-bold">
                  شاخص هوش محاسباتی (توانایی $\theta$)
                </CardTitle>
                <CardDescription className="text-xs">
                  برآورد مهارت کلی بر مبنای توزیع نرمال استاندارد
                </CardDescription>
              </div>
              <div className="rounded-xl bg-brand-subtle p-2 text-brand">
                <TrendingUp className="size-4.5" />
              </div>
            </CardHeader>
            <CardContent className="flex flex-col items-center justify-center py-6">
              <div className="relative flex size-36 items-center justify-center">
                <svg className="size-full -rotate-90" viewBox="0 0 100 100">
                  <circle
                    className="text-border-subtle"
                    strokeWidth="10"
                    stroke="currentColor"
                    fill="transparent"
                    r="40"
                    cx="50"
                    cy="50"
                  />
                  <circle
                    className="text-brand transition-all duration-1000"
                    strokeWidth="10"
                    strokeDasharray={251.2}
                    strokeDashoffset={251.2 * (1 - 0.78)}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="transparent"
                    r="40"
                    cx="50"
                    cy="50"
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center text-center">
                  <span className="text-2xl font-bold tracking-tight text-foreground">+۱.۴۲</span>
                  <span className="text-[11px] font-medium text-muted-foreground">رتبه برتر</span>
                </div>
              </div>
              <p className="mt-4 text-center text-xs text-muted-foreground">
                بالاتر از ۸۶٪ هم‌رده‌های سنی در تفکر الگوریتمی و منطق
              </p>
            </CardContent>
          </Card>

          {/* Time & Focus Bar Representation */}
          <Card className="rounded-3xl border-border-subtle shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-base font-bold">توزیع شایستگی ۵ بعدی</CardTitle>
                <CardDescription className="text-xs">
                  تفکیک ۵ محور شناختی ارزیابی‌شده
                </CardDescription>
              </div>
              <div className="rounded-xl bg-chart-2/15 p-2 text-chart-2">
                <Layers className="size-4.5" />
              </div>
            </CardHeader>
            <CardContent className="space-y-3.5 py-4">
              <SkillBar label="تفکر الگوریتمی" percent={88} color="bg-brand" />
              <SkillBar label="استدلال منطقی" percent={76} color="bg-chart-2" />
              <SkillBar label="حل مسئله و عیب‌یابی" percent={92} color="bg-chart-3" />
              <SkillBar label="ادراک فضایی و الگو" percent={64} color="bg-chart-4" />
              <SkillBar label="درک محاسباتی" percent={82} color="bg-chart-5" />
            </CardContent>
          </Card>
        </div>

        {/* 3. Verification & Interaction Harness (Testing Card for components) */}
        <Card className="rounded-3xl border-border-subtle shadow-sm">
          <CardHeader>
            <CardTitle>Shadcn/ui Verification</CardTitle>
            <CardDescription>Minimal component integration verification harness.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="max-w-[28rem]">
              <Input
                placeholder="تایپ جهت اعتبارسنجی فیلد ورودی..."
                className="rounded-xl border-border-subtle bg-surface-subtle"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="default" className="rounded-xl">
                دکمه اکشن پیش‌فرض
              </Button>
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline" className="rounded-xl border-border-subtle">
                    باز کردن دیالوگ آزمایشی
                  </Button>
                </DialogTrigger>
                <DialogContent className="rounded-3xl p-6">
                  <DialogHeader>
                    <DialogTitle>Dialog Verification</DialogTitle>
                    <DialogDescription>
                      Dialog component rendered and mounted successfully.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="py-4 text-sm leading-relaxed text-muted-foreground">
                    این پنجره مودال به عنوان بخشی از تست‌های خودکار یکپارچگی Shadcn/ui و Radix
                    Primitives به‌صورت کاملاً واکنش‌گرا و مطابق با توکن‌های پالت بنفش و فونت وزیرمتن
                    پیکربندی شده است.
                  </div>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="outline" className="rounded-xl">
                        Dismiss
                      </Button>
                    </DialogClose>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </CardContent>
          <CardFooter className="flex-wrap items-center justify-between gap-3 rounded-b-3xl border-t border-border-subtle bg-surface-subtle/50 px-6 py-4 text-xs text-muted-foreground">
            <span>Button, Input, Card, Dialog verified</span>
            <div className="flex items-center gap-2">
              <Button asChild variant="link" size="sm" className="text-brand">
                <Link to="/assessment">ورود به آزمون انطباقی</Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="rounded-xl border-border-subtle"
              >
                <Link to="/assessment/selection-lab">تست انتخاب سؤال</Link>
              </Button>
            </div>
          </CardFooter>
        </Card>
      </div>
    </AppShell>
  )
}

function SkillBar({ label, percent, color }: { label: string; percent: number; color: string }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-foreground">{label}</span>
        <span className="text-muted-foreground">{percent}٪</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-border-subtle">
        <div
          className={`h-full rounded-full ${color} transition-all duration-700`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}

/**
 * Contextual Right-Panel (پروفایل سریع دانش‌آموز، تقویم و سرفصل‌ها - الهام‌گرفته از رفرنس بصری)
 */
function StudentContextPanel() {
  return (
    <div className="space-y-6">
      {/* Profile Avatar Card with Progress Ring */}
      <div className="flex flex-col items-center text-center">
        <div className="relative mb-3 flex size-20 items-center justify-center">
          <svg className="size-full -rotate-90" viewBox="0 0 100 100">
            <circle
              className="text-border-subtle"
              strokeWidth="6"
              stroke="currentColor"
              fill="transparent"
              r="44"
              cx="50"
              cy="50"
            />
            <circle
              className="text-brand"
              strokeWidth="6"
              strokeDasharray={276.4}
              strokeDashoffset={276.4 * (1 - 0.85)}
              strokeLinecap="round"
              stroke="currentColor"
              fill="transparent"
              r="44"
              cx="50"
              cy="50"
            />
          </svg>
          <div className="absolute flex size-15 items-center justify-center rounded-full bg-brand-subtle text-base font-bold text-brand">
            دانش‌آموز
          </div>
        </div>
        <h3 className="text-sm font-bold text-foreground">کاربر دانش‌آموزی (رده سنی B)</h3>
        <p className="text-xs text-muted-foreground">پایه هشتم • گروه سنی ۱۱ تا ۱۴ سال</p>
      </div>

      {/* Mini Calendar / Session Schedule */}
      <div className="rounded-2xl border border-border-subtle bg-surface-subtle/50 p-4">
        <div className="mb-3 flex items-center justify-between text-xs">
          <span className="font-semibold text-foreground">جلسات سنجش هفته</span>
          <span className="text-[11px] text-muted-foreground">آذر ۱۴۰۳</span>
        </div>
        <div className="grid grid-cols-5 gap-1.5 text-center text-xs">
          {['ش', 'ی', 'د', 'س', 'چ'].map((d, i) => (
            <div
              key={d}
              className={`rounded-xl py-2 ${
                i === 2
                  ? 'bg-brand text-brand-foreground font-bold shadow-xs'
                  : 'bg-card text-muted-foreground'
              }`}
            >
              <div className="text-[10px]">{d}</div>
              <div className="mt-1 font-semibold">{10 + i}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Current Assessment Tasks */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs font-semibold text-foreground">
          <span>وضعیت ارزیابی‌ها</span>
          <span className="text-[11px] text-brand">مشاهده همه</span>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between rounded-2xl border border-border-subtle bg-card p-3 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 items-center justify-center rounded-xl bg-brand-subtle text-brand">
                <Code2 className="size-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground">الگوریتم و ساختار</p>
                <p className="text-[10px] text-muted-foreground">تکمیل‌شده</p>
              </div>
            </div>
            <CheckCircle2 className="size-4 text-emerald-500" />
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-border-subtle bg-card p-3 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 items-center justify-center rounded-xl bg-chart-2/15 text-chart-2">
                <Cpu className="size-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground">استدلال منطقی</p>
                <p className="text-[10px] text-muted-foreground">در انتظار اجرا</p>
              </div>
            </div>
            <span className="rounded-full bg-brand-subtle px-2 py-0.5 text-[10px] font-semibold text-brand">
              شروع
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
