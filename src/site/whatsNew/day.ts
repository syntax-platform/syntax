const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const DAY_AND_YEAR = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** "19 December", and its year once that is over. */
export function dayName(date: string): string {
  const day = new Date(date)
  return (day.getUTCFullYear() === new Date().getFullYear() ? DAY : DAY_AND_YEAR).format(day)
}
