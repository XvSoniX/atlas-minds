const digits = '۰۱۲۳۴۵۶۷۸۹'

export function latinDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => String(digit >= '۰' ? digit.charCodeAt(0) - 0x06f0 : digit.charCodeAt(0) - 0x0660))
}

export function persianDigits(value: string): string {
  return latinDigits(value).replace(/[0-9]/g, (digit) => digits[Number(digit)])
}

const calendar = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC' })

export function isoToJalali(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return ''
  const date = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return ''
  const parts = Object.fromEntries(calendar.formatToParts(date).map((part) => [part.type, part.value]))
  return `${parts.year}/${parts.month}/${parts.day}`
}

export function jalaliToIso(value: string): string | null {
  const normalized = latinDigits(value.trim()).replace(/-/g, '/')
  if (!/^\d{4}\/\d{2}\/\d{2}$/.test(normalized)) return null
  const year = Number(normalized.slice(0, 4))
  if (year < 1200 || year > 1500) return null
  const start = Date.UTC(year + 621, 1, 1)
  for (let offset = 0; offset < 430; offset++) {
    const date = new Date(start + offset * 86_400_000)
    const iso = date.toISOString().slice(0, 10)
    if (isoToJalali(iso) === normalized) return iso
  }
  return null
}

export function ageAtTehranDate(iso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null
  const now = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  if (iso > now) return null
  return Number(now.slice(0, 4)) - Number(iso.slice(0, 4)) - (now.slice(5) < iso.slice(5) ? 1 : 0)
}
