import type { SyntaxChannel } from '../core/channel'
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
  /** On Beta and not yet on Stable. A written update with a whole version, like v0.2.4, gets this by itself. */
  channel?: 'beta'
  /** Release version label shown beside the date, such as "v0.2.4". */
  version?: string
  /** ISO date, shown as "19 December 2026". */
  date: string
  /** What the update is about, in a few words, and in one sentence. */
  name?: string
  intro?: string
  /** The real app, by day and by night. */
  picture?: { day: string; night: string }
  parts: ReadonlyArray<{ title: string; points: readonly ChangePoint[] }>
}

const files = import.meta.glob<string>('./pictures/*.webp', { query: '?url', import: 'default', eager: true })

function pictureOf(id: string): Change['picture'] {
  const day = files[`./pictures/${id}-day.webp`], night = files[`./pictures/${id}-night.webp`]
  return day && night ? { day, night } : undefined
}

const coreOf = (version = '') => version.replace(/-.*/, '')

/** One entry for each version: the written one, or else everything the release notes of that version and its Betas said. */
export function oneForEachVersion(releases: readonly Change[], written: readonly Change[]): readonly Change[] {
  const onStable = new Set(releases.filter(release => !release.channel).map(release => release.version))
  const told = new Set(written.map(update => update.version))
  const updates = written.map((update): Change => (/^v\d+\.\d+\.\d+$/.test(update.version ?? '') && !onStable.has(update.version) ? { ...update, channel: 'beta' } : update))
  const others = new Map<string, Change>()
  for (const release of releases) {
    const version = coreOf(release.version)
    if (told.has(version)) continue
    const was = others.get(version)
    if (was && !was.channel) continue
    if (!was || !release.channel) {
      others.set(version, release.channel ? { ...release, id: `release-${version}-beta`, version } : release)
      continue
    }
    const leads = new Set(was.parts[0]!.points.map(point => point.lead))
    others.set(version, { ...was, parts: [{ ...was.parts[0]!, points: [...was.parts[0]!.points, ...release.parts[0]!.points.filter(point => !leads.has(point.lead))] }] })
  }
  return [...updates, ...others.values()].sort((a, b) => b.date.localeCompare(a.date) || Number(!!b.channel) - Number(!!a.channel))
}

export const CHANGES: readonly Change[] = oneForEachVersion(generatedReleases as readonly Change[], writtenUpdates as readonly Change[])
  .map(change => ({ ...change, picture: pictureOf(change.id) }))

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

/** The newest update with something to show. Only that opens by itself; the small ones wait on the page. */
export function latestStoryForChannel(channel: SyntaxChannel): Change | undefined {
  return changesForChannel(channel).find(change => change.picture)
}
