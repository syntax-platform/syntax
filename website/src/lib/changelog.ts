import { byDay, changesForChannel, type ChangeDay } from '../../../src/site/whatsNew/changes'

const LABEL = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/**
 * The app's own What's New (src/site/whatsNew/changes.ts), a day at a time, newest first. It is the only list of
 * changes, so the website and the app always say the same thing. A day's label is like "19 December 2026".
 */
export function changeDays(): (ChangeDay & { label: string })[] {
  return byDay(changesForChannel(process.env.VITE_SYNTAX_CHANNEL === 'beta' ? 'beta' : 'stable')).map(day => ({ ...day, label: LABEL.format(new Date(day.date)) }))
}
