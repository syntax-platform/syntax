import { changesForChannel } from '../../../src/site/whatsNew/changes'
import { APP } from './site'

interface ChangeDay {
  date: string
  /** "19 December 2026" */
  label: string
  /** The versions of that day somebody wrote about: what each is called, in one sentence, and the real app. */
  stories: { version: string; name: string; intro?: string; picture?: string }[]
  points: { part: string; lead: string; text: string; href?: string }[]
}

const LABEL = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/**
 * The app's own What's New (src/site/whatsNew/changes.ts), one entry per day, newest first. It is the only list of
 * changes, so the website and the app always say the same thing.
 */
export function changeDays(): ChangeDay[] {
  const days = new Map<string, ChangeDay>()
  for (const change of changesForChannel('stable')) {
    const day = days.get(change.date) ?? { date: change.date, label: LABEL.format(new Date(change.date)), stories: [], points: [] }
    if (change.name) day.stories.push({ version: change.version ?? '', name: change.name, intro: change.intro, picture: change.picture?.night })
    for (const part of change.parts) {
      for (const point of part.points) {
        day.points.push({ part: part.title, lead: point.lead, text: point.text, href: point.to ? `${APP}#${point.to}` : undefined })
      }
    }
    days.set(change.date, day)
  }
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date))
}
