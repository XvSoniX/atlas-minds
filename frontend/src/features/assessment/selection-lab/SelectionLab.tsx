import { useState, type FormEvent } from 'react'
import {
  Activity,
  ChartNoAxesColumn,
  ClipboardList,
  Dice5,
  FlaskConical,
  Play,
  TriangleAlert,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  PanelBadge,
  PanelCard,
  PanelSectionTitle,
  PanelState,
  StatCard,
  dimensionLabel as sharedDimensionLabel,
} from '@/components/shared'
import {
  AGE_BAND_LABEL,
  SelectionLabError,
  runSelectionTrace,
  type AgeBand,
  type SelectionTraceResult,
} from './api'

const faNumber = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 })

const formatNumber = (value: number | undefined) =>
  value === undefined ? '—' : faNumber.format(value)

const randomSeed = () => String(Math.floor(Math.random() * 1_000_000_000))

export default function SelectionLab() {
  const [seed, setSeed] = useState(randomSeed)
  const [ageBand, setAgeBand] = useState<AgeBand | ''>('')
  const [count, setCount] = useState(12)
  const [result, setResult] = useState<SelectionTraceResult | null>(null)
  const [error, setError] = useState<string>()
  const [running, setRunning] = useState(false)

  const run = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!/^[0-9]+$/.test(seed) || !Number.isSafeInteger(Number(seed))) {
      setError('Seed باید فقط شامل عدد باشد.')
      return
    }
    setRunning(true)
    setError(undefined)
    try {
      const response = await runSelectionTrace({
        seed: Number(seed),
        ageBand: ageBand || undefined,
        count: Math.min(Math.max(count, 1), 20),
      })
      setResult(response)
      if (response.steps.length === 0) {
        setError('پاسخ سرویس ساختار شناختهشدهای نداشت؛ خروجی خام در پایین نمایش داده میشود.')
      }
    } catch (cause) {
      setResult(null)
      setError(
        cause instanceof SelectionLabError
          ? cause.message
          : 'اجرای شبیهسازی ناموفق بود. اتصال به assessment-service را بررسی کنید.',
      )
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="space-y-5" dir="rtl">
      <PanelCard>
        <PanelSectionTitle
          icon={FlaskConical}
          title="اجرای شبیهسازی انتخاب سؤال"
          description="با Seed یکسان، مسیر انتخاب گویهها تکرارپذیر است؛ برای تست منطق انطباقی از همین استفاده کنید."
        />

        <form
          className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_8rem_auto] sm:items-end"
          onSubmit={run}
        >
          <label className="panel-field">
            <span>Seed</span>
            <span className="flex items-center gap-2">
              <Input
                dir="ltr"
                inputMode="numeric"
                pattern="[0-9]+"
                required
                value={seed}
                onChange={(event) => setSeed(event.target.value.replace(/[^0-9]/g, ''))}
                placeholder="123456"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="تولید Seed تصادفی"
                onClick={() => setSeed(randomSeed())}
              >
                <Dice5 />
              </Button>
            </span>
          </label>

          <label className="panel-field">
            <span>باند سنی</span>
            <select
              value={ageBand}
              onChange={(event) => setAgeBand(event.target.value as AgeBand | '')}
            >
              <option value="">همهی باندها</option>
              {(Object.keys(AGE_BAND_LABEL) as AgeBand[]).map((band) => (
                <option key={band} value={band}>
                  {AGE_BAND_LABEL[band]}
                </option>
              ))}
            </select>
          </label>

          <label className="panel-field">
            <span>تعداد گویه</span>
            <Input
              type="number"
              min={1}
              max={20}
              value={count}
              onChange={(event) => setCount(Number(event.target.value) || 1)}
            />
          </label>

          <Button
            type="submit"
            disabled={running}
            data-icon="inline-start"
            className="panel-primary-button sm:mb-0.5"
          >
            <Play />
            {running ? 'در حال اجرا…' : 'اجرای شبیهسازی'}
          </Button>
        </form>
      </PanelCard>

      {error && (
        <div
          role="alert"
          className="panel-note flex items-start gap-2 border-destructive/40 text-destructive"
        >
          <TriangleAlert size={17} className="mt-1 shrink-0" />
          {error}
        </div>
      )}

      {result && result.steps.length > 0 && (
        <>
          <div className="panel-stats">
            <StatCard label="Seed" value={String(result.seed)} icon={Dice5} tone="purple" />
            <StatCard
              label="گویههای انتخابشده"
              value={faNumber.format(result.summary?.stepCount ?? result.steps.length)}
              icon={ClipboardList}
              tone="blue"
            />
            <StatCard
              label="توان نهایی (θ)"
              value={formatNumber(result.summary?.finalTheta)}
              icon={Activity}
              tone="teal"
            />
            <StatCard
              label="خطای استاندارد (SE)"
              value={formatNumber(result.summary?.standardError)}
              icon={ChartNoAxesColumn}
              tone="orange"
            />
          </div>

          {result.summary?.dimensionCoverage && (
            <PanelCard>
              <PanelSectionTitle
                title="پوشش ابعاد"
                description="تعداد گویههای انتخابشده در هر بُعد روانسنجی."
              />
              <div className="flex flex-wrap gap-2">
                {Object.entries(result.summary.dimensionCoverage).map(([dimension, value]) => (
                  <PanelBadge key={dimension} tone="info">
                    {sharedDimensionLabel(dimension)}: {faNumber.format(value)}
                  </PanelBadge>
                ))}
              </div>
            </PanelCard>
          )}

          <PanelCard className="p-0">
            <PanelSectionTitle
              className="p-4"
              title="مسیر انتخاب"
              description="ترتیب گویهها، اطلاعات فیشر و توان برآوردی پس از هر گام."
            />
            <div className="overflow-x-auto">
              <table className="panel-table">
                <thead>
                  <tr>
                    <th>گام</th>
                    <th>کد گویه</th>
                    <th>بُعد</th>
                    <th>باند</th>
                    <th>سختی (b)</th>
                    <th>اطلاعات فیشر</th>
                    <th>θ</th>
                    <th>دلیل انتخاب</th>
                  </tr>
                </thead>
                <tbody>
                  {result.steps.map((step) => (
                    <tr key={`${step.order}-${step.itemCode}`}>
                      <td className="tabular-nums">{faNumber.format(step.order)}</td>
                      <td dir="ltr" className="font-mono text-xs">
                        {step.itemCode}{step.prompt && <span dir="rtl" className="mt-1 block max-w-xs font-sans text-foreground">{step.prompt}</span>}
                      </td>
                      <td>{step.dimension ? sharedDimensionLabel(step.dimension) : '—'}</td>
                      <td>
                        {step.ageBand && step.ageBand in AGE_BAND_LABEL
                          ? AGE_BAND_LABEL[step.ageBand as AgeBand]
                          : (step.ageBand ?? '—')}
                      </td>
                      <td className="tabular-nums">{formatNumber(step.difficulty)}</td>
                      <td className="tabular-nums">{formatNumber(step.information)}</td>
                      <td className="tabular-nums">{formatNumber(step.theta)}</td>
                      <td className="max-w-sm text-xs leading-7 text-muted-foreground">
                        {step.reason ?? '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PanelCard>
        </>
      )}

      {result && (
        <details className="panel-note">
          <summary className="cursor-pointer font-semibold">خروجی خام سرویس</summary>
          <pre dir="ltr" className="mt-3 max-h-72 overflow-auto text-[0.7rem] leading-6">
            {JSON.stringify(result.raw, null, 2)}
          </pre>
        </details>
      )}

      {!result && !error && (
        <PanelCard>
          <PanelState
            isEmpty
            emptyTitle="هنوز شبیهسازی اجرا نشده است"
            emptyHint="یک Seed وارد کنید و «اجرای شبیهسازی» را بزنید."
            icon={FlaskConical}
          />
        </PanelCard>
      )}
    </div>
  )
}
