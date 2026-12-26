import type { SyntaxChannel } from '../core/channel'
import { isBig, type Banner } from './banner/choose'
import generatedReleases from './generatedReleases.json'
import writtenUpdates from './updates.json'

/**
 * Syntax's own changelog, newest first, one entry for each version. People write the ones worth a name in updates.json,
 * with a picture of the real app (`npm run whats-new`). A version nobody wrote about shows the lines its release notes
 * had, which scripts/sync-whats-new.mjs brings in when a site is built.
 */
interface ChangePoint {
  /** The thing that changed, in a word or three. It reads as the start of the line. */
  lead: string
  /** One plain sentence on what the learner can do now. */
  text: string
  /** Where to see it. Makes the lead a link. */
  to?: string
  /** Optional GitHub contributor handles credited on this change. */
  authors?: readonly string[]
  /** An experiment, switched on in Settings, Labs. */
  labs?: boolean
}

export interface Change {
  /** What "seen" is measured by, so it never changes once people have it. */
  id: string
  /** On Beta or Alpha and not yet on Stable. A written update with a whole version, like v0.2.4, gets this by itself. */
  channel?: 'beta' | 'alpha'
  /** Release version label shown beside the date, such as "v0.2.4". */
  version?: string
  /** ISO date, shown as "19 December 2026". */
  date: string
  /** What the update is about, in a few words, and in one sentence. */
  name?: string
  intro?: string
  /** A version that stands out: it gets a large banner, and chooses it itself. */
  big?: boolean
  /** Any part of its banner that it chooses itself (banner/choose.ts). */
  banner?: Partial<Banner>
  /** The real app, by day and by night, in the shape of a computer or a phone. */
  picture?: { day: string; night: string; phone: boolean }
  parts: ReadonlyArray<{ title: string; points: readonly ChangePoint[] }>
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

/** The version in a label or an id: v0.2.4 in "v0.2.4", "release-v0.2.4" and "v0.2.4-beta.20261224.7", and the 12th Beta in "v1.0.0-beta.12". */
function versionOf(text = ''): Version | undefined {
  const found = /(?:^|-)v(\d+)\.(\d+)(?:\.(\d+)(?:-beta\.(\d+)$)?)?/.exec(text)
  return found ? [Number(found[1]), Number(found[2]), Number(found[3] ?? 0), found[4] ? Number(found[4]) : Infinity] : undefined
}

const nameOfVersion = ([major, minor, patch, beta]: Version) => `v${major}.${minor}.${patch}${beta === Infinity ? '' : `-beta.${beta}`}`

const compare = (a?: Version, b?: Version) =>
  a && b ? a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || (a[3] === b[3] ? 0 : a[3] - b[3]) : Number(!!a) - Number(!!b)

/** One entry for each version, and for each counted Beta: the written one, or else everything the release notes of that version and its Betas said. */
export function oneForEachVersion(releases: readonly Change[], written: readonly Change[]): readonly Change[] {
  // Stable has every version up to its newest, also one whose notes never arrived.
  const stable = releases.filter(release => !release.channel).map(release => versionOf(release.version)).sort(compare).at(-1)
  const told = new Set(written.map(update => versionOf(update.version)).filter(version => !!version).map(nameOfVersion))
  const updates = written.map((update): Change => (/^v\d+\.\d+\.\d+$/.test(update.version ?? '') && compare(versionOf(update.version), stable) > 0 ? { ...update, channel: 'beta' } : update))
  const others = new Map<string, Change>()
  for (const release of releases) {
    const points = release.parts[0]?.points
    const at = versionOf(release.version)
    const version = at ? nameOfVersion(at) : String(release.version)
    if (!points?.length || told.has(version)) continue
    if (at && at[3] !== Infinity) {
      others.set(version, release)
      continue
    }
    const was = others.get(version)
    if (was && !was.channel) continue
    if (!was || !release.channel) {
      others.set(version, release.channel ? { ...release, id: `release-${version}-beta`, version } : release)
      continue
    }
    const leads = new Set(was.parts[0]!.points.map(point => point.lead))
    others.set(version, { ...was, parts: [{ ...was.parts[0]!, points: [...was.parts[0]!.points, ...points.filter(point => !leads.has(point.lead))] }] })
  }
  return [...updates, ...others.values()].sort((a, b) => b.date.localeCompare(a.date) || compare(versionOf(b.version), versionOf(a.version)))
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

/** What an update is called. One nobody named is told by what it touched. */
export function nameOf(change: Change): string {
  if (change.name) return change.name
  const [first] = change.parts
  const touched = change.parts.length > 1 ? change.parts.map(part => part.title) : (first?.points ?? []).map(point => point.lead.replace(/\.$/, ''))
  return [...new Set(touched)].slice(0, 3).join(', ')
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
