// A calendar day on this device, written YYYY-MM-DD.
export const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/

export function toLocalDayKey(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseLocalDayKey(
  dayKey: string,
): { year: number; month: number; day: number; utcMs: number } | null {
  if (!DAY_KEY_RE.test(dayKey)) return null
  const year = Number.parseInt(dayKey.slice(0, 4), 10)
  const month = Number.parseInt(dayKey.slice(5, 7), 10)
  const day = Number.parseInt(dayKey.slice(8, 10), 10)
  const utcMs = Date.UTC(year, month - 1, day)
  const check = new Date(utcMs)
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null
  }
  return { year, month, day, utcMs }
}

export function formatUtcDayKey(utcMs: number): string {
  const d = new Date(utcMs)
  const year = d.getUTCFullYear()
  const month = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
