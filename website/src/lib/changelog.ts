import { changesForChannel, type Change } from '../../../src/site/whatsNew/changes'

interface ChangeDay {
  date: string
  /** "19 December 2026" */
  label: string
  changes: Change[]
}

const LABEL = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/**
 * The app's own What's New (src/site/whatsNew/changes.ts), a day at a time, newest first. It is the only list of
 * changes, so the website and the app always say the same thing.
 */
export function changeDays(): ChangeDay[] {
  const days = new Map<string, ChangeDay>()
  for (const change of changesForChannel('stable')) {
    const day = days.get(change.date) ?? { date: change.date, label: LABEL.format(new Date(change.date)), changes: [] }
    day.changes.push(change)
    days.set(change.date, day)
  }
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date))
}
