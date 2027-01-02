import { getChannel, type SyntaxChannel } from '../core/channel'
import { isBig, type Banner } from './banner/choose'
import generatedReleases from './generatedReleases.json'
import type { ArtName } from './art/names'
import type { UpdateIconName } from './icons'
import writtenUpdates from './updates.json'

/**
 * Syntax's own changelog, newest first, one entry for each version, written in updates.json as the skill write-an-update says.
 * It is the one source of words: this pop-up and page, the website and the release on GitHub (scripts/generate-release-notes.mjs)
 * all say it. A version nobody wrote about is told by its commits, which scripts/sync-whats-new.mjs brings in as a site is built.
 */
export interface ChangePoint {
  /** What the new thing is called, in a few words. */
  title: string
  /** One full sentence: what someone can do with it. */
  text?: string
  /** Where to see it. Makes it a link. */
  to?: string
  /** A new course of Syntax's own, by its id: it brings its picture and where it opens. */
  course?: string
  /** Who made this one, where it is not everybody who made the update. */
  by?: readonly string[]
  /** The sign of the part of Syntax it is about (icons.ts). */
  icon?: UpdateIconName
  /** A picture of ours, large over its words, in place of the sign (art/names.ts). */
  art?: ArtName
}

export interface Change {
  /** What "seen" is measured by, so it never changes once people have it. */
  id: string
  /** On Beta and not yet on Stable. A written update gets this by itself. */
  channel?: 'beta'
  /** The release it is about, such as "v1.0.0-beta.30". */
  version?: string
  /** ISO date, shown as "19 December 2026". */
  date: string
  /** What the update is about, in a few words, and in one sentence. */
  name: string
  intro?: string
  /** Who made it, by their names on GitHub. */
  by?: readonly string[]
  /** A version that stands out: it gets a large banner, and chooses it itself. */
  big?: boolean
  /** Any part of its banner that it chooses itself (banner/choose.ts). */
  banner?: Partial<Banner>
  /** The real app, by day and by night, in the shape of a computer or a phone. */
  picture?: { day: string; night: string; phone: boolean }
  changes: readonly ChangePoint[]
  /** What only works as it should again, a sentence each. Folded away. */
  fixes?: readonly string[]
}

const files = import.meta.glob<string>('./pictures/*.webp', { query: '?url', import: 'default', eager: true })

function pictureOf(id: string): Change['picture'] {
  const [phone] = [false, true].filter(phone => files[`./pictures/${id}${phone ? '-phone' : ''}-day.webp`])
  if (phone === undefined) return undefined
  const of = (time: string) => files[`./pictures/${id}${phone ? '-phone' : ''}-${time}.webp`]!
  return { day: of('day'), night: of('night'), phone }
}

/** The last part is which Beta of it, where they are counted. The version itself comes after all of them. */
type Version = readonly [number, number, number, number]

/** The version in a label or an id: v0.2.4 in "v0.2.4" and "release-v0.2.4", and the 12th Beta in "v1.0.0-beta.12". */
function versionOf(text = ''): Version | undefined {
  const found = /(?:^|-)v(\d+)\.(\d+)(?:\.(\d+)(?:-beta\.(\d+)$)?)?/.exec(text)
  return found ? [Number(found[1]), Number(found[2]), Number(found[3] ?? 0), found[4] ? Number(found[4]) : Infinity] : undefined
}

const compare = (a?: Version, b?: Version) =>
  a && b ? a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || (a[3] === b[3] ? 0 : a[3] - b[3]) : Number(!!a) - Number(!!b)

/** One entry for each version and each Beta, newest first: the written one, or else what its release notes said. */
export function oneForEachVersion(releases: readonly Change[], written: readonly Change[]): readonly Change[] {
  // Stable has every version up to its newest, also one whose notes never arrived.
  const stable = releases.filter(release => !release.channel).map(release => versionOf(release.version)).sort(compare).at(-1)
  const told = new Set(written.map(update => update.version))
  const updates = written.map((update): Change => (versionOf(update.version) && compare(versionOf(update.version), stable) > 0 ? { ...update, channel: 'beta' } : update))
  const others = releases.filter(release => release.name && !told.has(release.version))
  return [...updates, ...others].sort((a, b) => b.date.localeCompare(a.date) || compare(versionOf(b.version), versionOf(a.version)))
}

export const CHANGES: readonly Change[] = oneForEachVersion(generatedReleases as readonly Change[], writtenUpdates as readonly Change[])
  .map(change => ({ ...change, picture: pictureOf(change.id) }))

/** Its banner is a large one. */
export const isLarge = (change: Change): boolean => isBig(change) || !!change.picture

export function isBetaChange(change: Change): boolean {
  return change.channel === 'beta'
}

/** The updates a channel shows: Stable leaves out what is only on Beta so far. */
export function changesForChannel(channel: SyntaxChannel): readonly Change[] {
  return channel === 'stable' ? CHANGES.filter(change => !isBetaChange(change)) : CHANGES
}

export function latestChangeForChannel(channel: SyntaxChannel): Change | undefined {
  return changesForChannel(channel)[0]
}

/**
 * What came after the one with this id. Its entry may be gone or renamed (a Beta's becomes Stable's), so its version
 * counts too. After an id that says nothing it is only the newest.
 */
export function changesSince(id: string, changes: readonly Change[]): readonly Change[] {
  const at = changes.findIndex(change => change.id === id)
  if (at >= 0) return changes.slice(0, at)
  const seen = versionOf(id)
  return seen ? changes.filter(change => change.version && compare(versionOf(change.version), seen) > 0) : changes.slice(0, 1)
}

export interface ChangeDay {
  date: string
  changes: Change[]
}

/** A day at a time, in the order they come. */
export function byDay(changes: readonly Change[]): ChangeDay[] {
  const days: ChangeDay[] = []
  for (const change of changes) {
    if (days.at(-1)?.date === change.date) days.at(-1)!.changes.push(change)
    else days.push({ date: change.date, changes: [change] })
  }
  return days
}

/** The updates someone made, newest first. */
export const updatesBy = (name: string): readonly Change[] => changesForChannel(getChannel()).filter(change => change.by?.includes(name))
