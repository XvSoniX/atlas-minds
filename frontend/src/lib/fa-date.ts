const PARTS = new Intl.DateTimeFormat('fa-IR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Tehran',
})

/**
 * "۱۱ آذر ۱۴۰۵" — day, month, year. Intl puts the year first in some engines, so the
 * parts are re-ordered by hand.
 */
export function formatFaDate(value: Date | string | number = new Date()): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const parts = Object.fromEntries(PARTS.formatToParts(date).map((part) => [part.type, part.value]))
  return `${parts.day} ${parts.month} ${parts.year}`
}
