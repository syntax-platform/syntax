// Old things Syntax still accepts for a little while: an older address, a setting an earlier build saved, an older
// request or connection. Each is announced, shown on Home until its cut-off day, switched off on that day by the date
// itself, and then deleted (docs/running/old-formats.md, skill retire-old-format). A test fails once a cut-off has
// passed, so the code that reads the old thing cannot outlive its date.
//
// Learning progress and courses are never listed here: every older shape of those is read forever.

export interface Retiring {
  /** A short name, in Title Case. */
  title: string
  /** What changes, in one plain sentence without the date: the date is added from `cutOff`. */
  change: string
  /** The one step to take, or that there is nothing to do. */
  step: string
  /** The day it was announced, YYYY-MM-DD. */
  announced: string
  /** The day it stops working, YYYY-MM-DD, from 00:00 UTC. One month by default, three when an outside AI or program relies on it, never more than six. */
  cutOff: string
  /** What someone who still meets it after the cut-off is told, with what to do. */
  after: string
  /** For builders: where the old thing is read and how it is upgraded until the cut-off. */
  upgrade: string
}

const LIST = {
  'older-channel-key': {
    title: 'Older Beta Choice',
    change: 'Syntax stops reading the Beta choice that its first Beta build saved.',
    step: 'Nothing to do: opening Syntax moves your choice to where it is kept now.',
    announced: '2026-12-21',
    cutOff: '2027-01-21',
    after: 'Syntax no longer reads the Beta choice an early build saved. To use Beta, choose it again in Settings.',
    upgrade:
      'src/site/core/channelPreference.ts moves syntax.channel.preferred.v1 to syntax.channel-preference.v1 at start-up; src/site/channelSky/channelSky.ts reads it before the page draws.',
  },
} as const satisfies Record<string, Retiring>

export type RetiringId = keyof typeof LIST
export const RETIRING: Readonly<Record<RetiringId, Retiring>> = LIST

const ids = Object.keys(LIST) as RetiringId[]

/** The moment the cut-off begins. */
export const cutOffTime = (item: Retiring): number => Date.parse(`${item.cutOff}T00:00:00Z`)

/** Past its cut-off: the old thing is refused, whatever code is still there. */
export const isCut = (item: Retiring, now = Date.now()): boolean => now >= cutOffTime(item)

/** Announced and not yet cut off, soonest first: what Home and What's New tell everyone about. */
export function changingSoon(now = Date.now()): { id: RetiringId; item: Retiring }[] {
  return ids
    .map(id => ({ id, item: RETIRING[id] }))
    .filter(({ item }) => now >= Date.parse(`${item.announced}T00:00:00Z`) && !isCut(item, now))
    .sort((a, b) => cutOffTime(a.item) - cutOffTime(b.item))
}

/** The cut-off as words, like "21 January 2027". */
export const cutOffDay = (item: Retiring): string =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(cutOffTime(item))

/**
 * The standard headers for a server answer that used an old way in: Deprecation (RFC 9745, the day it was announced)
 * and Sunset (RFC 8594, the cut-off).
 */
export function retiringHeaders(item: Retiring): { Deprecation: string; Sunset: string } {
  return {
    Deprecation: `@${Math.floor(Date.parse(`${item.announced}T00:00:00Z`) / 1000)}`,
    Sunset: new Date(cutOffTime(item)).toUTCString(),
  }
}
