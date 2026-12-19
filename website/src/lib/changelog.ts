import { CHANGES } from '../../../src/site/whatsNew/changes'
import { APP } from './site'

export interface ChangeDay {
  date: string
  /** "19 December 2026" */
  label: string
  points: { part: string; lead: string; text: string; href?: string }[]
}

const LABEL = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/**
 * The app's own What's New (src/site/whatsNew/changes.ts), one entry per day, newest first. It is the only list of
 * changes, so the website and the app always say the same thing.
 */
export function changeDays(): ChangeDay[] {
  const days = new Map<string, ChangeDay>()
  for (const change of CHANGES) {
    const day = days.get(change.date) ?? { date: change.date, label: LABEL.format(new Date(change.date)), points: [] }
    for (const part of change.parts) {
      for (const point of part.points) {
        day.points.push({ part: part.title, lead: point.lead, text: point.text, href: point.to ? `${APP}#${point.to}` : undefined })
      }
    }
    days.set(change.date, day)
  }
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date))
}

/** The newest days, for the home page. */
export function latestChanges(count: number): ChangeDay[] {
  return changeDays().slice(0, count)
}
