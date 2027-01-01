const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const DAY_AND_YEAR = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** "Today", "Yesterday", "19 December", and with its year only once that could be another December. */
export function dayName(date: string, now = new Date()): string {
  const day = new Date(date)
  const ago = (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - day.getTime()) / 86_400_000
  if (ago === 0) return 'Today'
  if (ago === 1) return 'Yesterday'
  return (ago < 300 ? DAY : DAY_AND_YEAR).format(day)
}
