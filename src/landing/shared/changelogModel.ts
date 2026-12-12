// The changelog is never written by hand (N60 item 5). It is the list of pull requests merged into
// `next`, read live from GitHub. Their titles are conventional ("fix(home): let Continue lead the
// page"), so this file turns each title into a plain line, a kind and an area, and groups them by day.

export type ChangeKind = 'new' | 'fixed' | 'better' | 'faster' | 'behind'

/** A merged pull request, as much of it as the page needs. */
export interface MergedPull {
  number: number
  title: string
  url: string
  mergedAt: string
}

export interface ChangeItem {
  number: number
  url: string
  kind: ChangeKind
  area: string | null
  text: string
  mergedAt: string
}

export interface ChangeDay {
  /** The day in the reader's own calendar, as yyyy-mm-dd. */
  day: string
  items: ChangeItem[]
  /** Work a learner never sees (tests, docs, tooling), kept apart and folded away. */
  behind: ChangeItem[]
}

export const KIND_LABEL: Record<ChangeKind, string> = {
  new: 'New',
  fixed: 'Fixed',
  better: 'Better',
  faster: 'Faster',
  behind: 'Behind the scenes',
}

const TYPE_KIND: Record<string, ChangeKind> = {
  feat: 'new',
  feature: 'new',
  fix: 'fixed',
  perf: 'faster',
  refine: 'better',
  refactor: 'better',
  style: 'better',
  ui: 'better',
  docs: 'behind',
  doc: 'behind',
  test: 'behind',
  tests: 'behind',
  chore: 'behind',
  ci: 'behind',
  build: 'behind',
  revert: 'behind',
  plan: 'behind',
}

/** Scopes as plain words a learner would use. An unknown scope is shown as itself, capitalised. */
const AREA_NAME: Record<string, string> = {
  home: 'Home',
  library: 'Library',
  profile: 'Profile',
  course: 'Courses',
  courses: 'Courses',
  lesson: 'Lessons',
  player: 'Lessons',
  parts: 'Lessons',
  site: 'Website',
  web: 'Website',
  frame: 'Website',
  landing: 'Website',
  sema: 'Sema',
  sound: 'Sound',
  sounds: 'Sound',
  settings: 'Settings',
  search: 'Search',
  welcome: 'Welcome',
  onboarding: 'Welcome',
  offline: 'Offline',
  account: 'Account',
  auth: 'Account',
  clerk: 'Account',
  planets: 'Planets',
  planet: 'Planets',
  orbit: 'Planets',
  canvas: 'Syntax Create',
  create: 'Syntax Create',
  cli: 'Command line',
  server: 'Server',
  speed: 'Speed',
  perf: 'Speed',
  a11y: 'Accessibility',
  errors: 'Errors',
  'sign-in': 'Account',
  add: 'Add a Course',
  editor: 'Syntax Create',
  sdk: 'Command line',
}

const CONVENTIONAL = /^\s*([a-zA-Z]+)(?:\(([^)]*)\))?(!)?\s*:\s*(.+)$/
const TRAILING_NUMBER = /\s*\(#\d+\)\s*$/

function areaFor(scope: string | undefined): string | null {
  if (!scope) return null
  const first = scope.split(/[,/ ]/)[0]?.trim().toLowerCase() ?? ''
  if (!first) return null
  return AREA_NAME[first] ?? first.charAt(0).toUpperCase() + first.slice(1)
}

function sentence(text: string): string {
  const clean = text.replace(TRAILING_NUMBER, '').replace(/\s+/g, ' ').trim().replace(/\.$/, '')
  return clean.charAt(0).toUpperCase() + clean.slice(1)
}

/** One pull request title as a changelog line. A title that is not conventional counts as better. */
export function readTitle(title: string): { kind: ChangeKind; area: string | null; text: string } {
  const match = CONVENTIONAL.exec(title)
  if (!match) return { kind: 'better', area: null, text: sentence(title) }
  const [, type = '', scope, , rest = ''] = match
  const kind = TYPE_KIND[type.toLowerCase()] ?? 'better'
  return { kind, area: areaFor(scope), text: sentence(rest) }
}

/** The reader's own calendar day for a moment in time, as yyyy-mm-dd. */
export function localDay(iso: string): string {
  const d = new Date(iso)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** Newest day first, newest change first within a day. */
export function groupByDay(pulls: readonly MergedPull[]): ChangeDay[] {
  const sorted = [...pulls].sort((a, b) => b.mergedAt.localeCompare(a.mergedAt))
  const days = new Map<string, ChangeDay>()
  for (const pull of sorted) {
    const read = readTitle(pull.title)
    const item: ChangeItem = { number: pull.number, url: pull.url, mergedAt: pull.mergedAt, ...read }
    const key = localDay(pull.mergedAt)
    let day = days.get(key)
    if (!day) {
      day = { day: key, items: [], behind: [] }
      days.set(key, day)
    }
    if (item.kind === 'behind') day.behind.push(item)
    else day.items.push(item)
  }
  return [...days.values()]
}

/** The newest changes a learner would notice, for the landing page. */
export function latestChanges(pulls: readonly MergedPull[], count: number): ChangeItem[] {
  return groupByDay(pulls)
    .flatMap(day => day.items)
    .slice(0, count)
}

export function formatDay(day: string, locale?: string): string {
  const [y, m, d] = day.split('-').map(Number)
  const date = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
  return date.toLocaleDateString(locale, { month: 'long', day: 'numeric', year: 'numeric' })
}

/** The fields this page needs from GitHub's list of pull requests. Anything unmerged is dropped. */
export function readPulls(raw: unknown): MergedPull[] {
  if (!Array.isArray(raw)) return []
  const out: MergedPull[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const e = entry as Record<string, unknown>
    if (typeof e.merged_at !== 'string' || typeof e.title !== 'string' || typeof e.number !== 'number') continue
    if (typeof e.html_url !== 'string' || !e.html_url.startsWith('https://github.com/')) continue
    out.push({ number: e.number, title: e.title, url: e.html_url, mergedAt: e.merged_at })
  }
  return out
}

const DAY_MS = 24 * 60 * 60 * 1000
const WEEK_MS = 7 * DAY_MS

/**
 * How many changes landed in each of the last `spans` stretches of `spanMs`, oldest first, ending at
 * `now`. When the list may be cut short (GitHub gave full pages), stretches older than the oldest
 * change in it are left off rather than shown as quiet.
 */
function countsBy(pulls: readonly MergedPull[], spanMs: number, spans: number, now: number, maybeCut: boolean): number[] {
  const counts = new Array<number>(Math.max(0, spans)).fill(0)
  let oldest = Infinity
  for (const pull of pulls) {
    const t = Date.parse(pull.mergedAt)
    if (!Number.isFinite(t)) continue
    oldest = Math.min(oldest, t)
    const ago = Math.floor((now - t) / spanMs)
    if (ago >= 0 && ago < spans) counts[spans - 1 - ago]! += 1
  }
  if (!maybeCut || !Number.isFinite(oldest)) return counts
  const covered = Math.min(spans, Math.floor((now - oldest) / spanMs) + 1)
  return counts.slice(spans - covered)
}

/** Changes a week at a time for the last `weeks` weeks, oldest week first. */
export function weeklyCounts(pulls: readonly MergedPull[], weeks: number, now: number, maybeCut = false): number[] {
  return countsBy(pulls, WEEK_MS, weeks, now, maybeCut)
}

/** Changes a day at a time for the last `days` days, oldest day first. */
export function dailyCounts(pulls: readonly MergedPull[], days: number, now: number, maybeCut = false): number[] {
  return countsBy(pulls, DAY_MS, days, now, maybeCut)
}

/** One list from several pages of pull requests, each change once, newest first. */
export function joinPages(...pages: readonly (readonly MergedPull[])[]): MergedPull[] {
  const seen = new Map<number, MergedPull>()
  for (const page of pages) for (const pull of page) if (!seen.has(pull.number)) seen.set(pull.number, pull)
  return [...seen.values()].sort((a, b) => Date.parse(b.mergedAt) - Date.parse(a.mergedAt))
}

/** How many changes landed in the last `days` days. */
export function countSince(pulls: readonly MergedPull[], days: number, now: number): number {
  const from = now - days * 24 * 60 * 60 * 1000
  return pulls.filter(p => {
    const t = Date.parse(p.mergedAt)
    return Number.isFinite(t) && t >= from && t <= now
  }).length
}
