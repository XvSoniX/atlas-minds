import { isoToJalali, jalaliToIso, latinDigits, persianDigits } from '@/lib/jalali-date'

const PERSIAN_MONTHS = [
  { value: '01', label: 'فروردین' },
  { value: '02', label: 'اردیبهشت' },
  { value: '03', label: 'خرداد' },
  { value: '04', label: 'تیر' },
  { value: '05', label: 'مرداد' },
  { value: '06', label: 'شهریور' },
  { value: '07', label: 'مهر' },
  { value: '08', label: 'آبان' },
  { value: '09', label: 'آذر' },
  { value: '10', label: 'دی' },
  { value: '11', label: 'بهمن' },
  { value: '12', label: 'اسفند' },
]

export function currentJalaliYear(): number {
  const todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  const j = isoToJalali(todayIso)
  return j ? Number(j.slice(0, 4)) : 1405
}

function daysInJalaliMonth(year: number, month: number): number {
  if (month <= 6) return 31
  if (month <= 11) return 30
  if (!year) return 29
  return jalaliToIso(`${String(year).padStart(4, '0')}/12/30`) ? 30 : 29
}

export function JalaliDateField({
  label,
  value,
  onChange,
  minYear,
  maxYear,
}: {
  label: string
  value: string
  onChange: (next: string) => void
  minYear: number
  maxYear: number
}) {
  const normalized = latinDigits(value).replace(/-/g, '/')
  const parts = normalized.split('/')
  const year = parts[0] && /^\d{4}$/.test(parts[0]) ? parts[0] : ''
  const month = parts[1] && /^\d{2}$/.test(parts[1]) ? parts[1] : ''
  const day = parts[2] && /^\d{2}$/.test(parts[2]) ? parts[2] : ''

  const years: number[] = []
  for (let y = maxYear; y >= minYear; y--) years.push(y)

  const maxDay = daysInJalaliMonth(Number(year || maxYear), Number(month || 1))
  const days = Array.from({ length: maxDay }, (_, idx) => String(idx + 1).padStart(2, '0'))

  const update = (nextYear: string, nextMonth: string, nextDay: string) => {
    if (!nextYear && !nextMonth && !nextDay) {
      onChange('')
      return
    }
    const clampedMax = daysInJalaliMonth(Number(nextYear || maxYear), Number(nextMonth || 1))
    const safeDay = nextDay && Number(nextDay) > clampedMax ? String(clampedMax).padStart(2, '0') : nextDay
    onChange(`${nextYear}/${nextMonth}/${safeDay}`)
  }

  return (
    <div className="business-field">
      <span>{label}</span>
      <div style={{ display: 'grid', gridTemplateColumns: '1.05fr 1.4fr 1.15fr', gap: '0.45rem' }}>
        <select aria-label={`${label} - روز`} value={day} onChange={(e) => update(year, month, e.target.value)}>
          <option value="">روز</option>
          {days.map((d) => (
            <option key={d} value={d}>
              {persianDigits(d)}
            </option>
          ))}
        </select>
        <select aria-label={`${label} - ماه`} value={month} onChange={(e) => update(year, e.target.value, day)}>
          <option value="">ماه</option>
          {PERSIAN_MONTHS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
        <select aria-label={`${label} - سال`} value={year} onChange={(e) => update(e.target.value, month, day)}>
          <option value="">سال</option>
          {years.map((y) => (
            <option key={y} value={String(y)}>
              {persianDigits(String(y))}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
