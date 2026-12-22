import { logWarn } from '../core/log'
import { setAside } from '../core/storage/setAside'
import type { CourseDoc } from '@syntax-platform/course'
import { docFromLegacy } from './fromDoc'
import type { Maker } from './maker'
import { resolveSharedCourseCoverStyle } from '../components/courseColors'
import type { CourseArtKind, CourseCoverHue } from '../library/libraryModel'
import { SITE_COURSES_EVENT, clearUnifiedCourseState, deriveCourseOrigin } from './courseStateStore'
import type {
  CourseOrigin,
  SiteCourseCover,
  SiteCourseLesson,
  SiteExtensionKind,
  SiteExtensionRecord,
} from './types'

export const SITE_EXTENSIONS_STORAGE_KEY = 'syntax.site.extensions.v1'
const SITE_LIBRARY_LEFT_KEY = 'syntax.site.library-left.v1'
const SITE_INSTALLED_ORDER_KEY = 'syntax.installed.order.v1'

const VALID_HUES = new Set<CourseCoverHue>([
  'blue',
  'violet',
  'amber',
  'rose',
  'green',
  'teal',
  'indigo',
  'emerald',
  'sky',
  'orange',
  'coral',
  'plum',
  'neutral',
])

const VALID_ARTS = new Set<CourseArtKind>([
  'slope',
  'path',
  'wave',
  'dice',
  'dots',
  'gate',
  'bars',
  'tree',
  'orbit',
  'angle',
  'arc',
  'sort',
  'pen',
  'formula',
  'letter',
])

function emitSiteCoursesChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SITE_COURSES_EVENT))
  }
}

export function sanitizeId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
}

function normalizeCover(
  courseId: string,
  candidate?: Partial<SiteCourseCover>,
  accentColor?: string,
): SiteCourseCover {
  const fallback = resolveSharedCourseCoverStyle(courseId, accentColor, true)
  const hue = candidate?.hue && VALID_HUES.has(candidate.hue) ? candidate.hue : fallback.hue
  const art = candidate?.art && VALID_ARTS.has(candidate.art) ? candidate.art : fallback.art
  const description =
    typeof candidate?.description === 'string' && candidate.description.trim()
      ? candidate.description.trim()
      : 'Geometric cover artwork'
  return { hue, art, description }
}

function isStoredExtension(value: unknown): value is SiteExtensionRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const rec = value as Record<string, unknown>
  return (
    typeof rec.id === 'string' &&
    rec.id.length > 0 &&
    (rec.kind === 'course' || rec.kind === 'tool') &&
    typeof rec.name === 'string' &&
    rec.name.length > 0 &&
    typeof rec.enabled === 'boolean' &&
    typeof rec.installedAt === 'number' &&
    (rec.kind !== 'course' || readableCourse(value as SiteExtensionRecord))
  )
}

function readableCourse(record: SiteExtensionRecord): boolean {
  try {
    const doc = record.doc ?? docFromLegacy(record)
    return doc.id === record.id && typeof doc.name === 'string' &&
      [doc.subject, doc.author, doc.description].every(value => value == null || typeof value === 'string') &&
      Array.isArray(doc.lessons) && doc.lessons.every(lesson =>
        typeof lesson?.id === 'string' && typeof lesson.name === 'string' &&
        Array.isArray(lesson.pages) && lesson.pages.every(page => typeof page?.id === 'string' && typeof page.kind === 'string'))
  } catch {
    return false
  }
}

interface Installed {
  records: SiteExtensionRecord[]
  /** What this build cannot read, kept as it is. */
  skipped: unknown[]
}

/** The last read, good for as long as the saved text is the same. A record is replaced, never changed in place. */
let lastInstalled: (Installed & { raw: string }) | null = null

function installedSnapshot(): Installed | null {
  try {
    const raw = localStorage.getItem(SITE_EXTENSIONS_STORAGE_KEY) ?? '[]'
    if (raw === lastInstalled?.raw) return lastInstalled
    const parsed: unknown = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      const records: SiteExtensionRecord[] = []
      const skipped: unknown[] = []
      for (const item of parsed) (isStoredExtension(item) ? records : skipped).push(item)
      lastInstalled = { raw, records, skipped }
      return lastInstalled
    }
  } catch {
    // Not JSON. Handled below with a list of the wrong shape.
  }
  if (setAside(SITE_EXTENSIONS_STORAGE_KEY)) return { records: [], skipped: [] }
  logWarn('courses', 'courses.read_failed', 'Your courses could not be read. Reopen Syntax and try again.')
  return null
}

export function readInstalledExtensions(): SiteExtensionRecord[] {
  return installedSnapshot()?.records ?? []
}

function writeInstalledExtensions(records: SiteExtensionRecord[], skipped: unknown[]): boolean {
  try {
    const raw = JSON.stringify([...records, ...skipped])
    localStorage.setItem(SITE_EXTENSIONS_STORAGE_KEY, raw)
    lastInstalled = { raw, records, skipped }
    emitSiteCoursesChanged()
    return true
  } catch {
    return false
  }
}

export interface InstallSiteExtensionInput {
  id: string
  kind: SiteExtensionKind
  name: string
  subject?: string | null
  author?: string
  quietLine?: string
  cover?: SiteCourseCover
  lessons?: readonly SiteCourseLesson[]
  source?: SiteExtensionRecord['source']
  isSample?: boolean
  createdAt?: number
  origin?: CourseOrigin
  brokenReason?: string | null
  /** A course's document. Given, the name, words, picture and lessons all come from it. */
  doc?: CourseDoc
  /** The course's id on the course server, when it came from there. */
  serverId?: string
  serverVersion?: number
  /** The account the server says it belongs to. */
  maker?: Maker | null
}

export function installSiteExtension(
  input: InstallSiteExtensionInput,
): { ok: true; record: SiteExtensionRecord } | { ok: false; error: string } {
  const id = sanitizeId(input.id)
  const name = input.name.trim()
  if (!id || !name) {
    return { ok: false, error: 'Missing extension name or identifier.' }
  }

  const snapshot = installedSnapshot()
  if (!snapshot) return { ok: false, error: 'Your courses could not be read. Reopen Syntax and try again.' }
  const { records: existing, skipped } = snapshot
  const now = Date.now()
  const prev = existing.find(item => item.id === id)
  // A course is stored as its document and nothing else: every screen works its course out from it.
  const doc =
    input.kind === 'course'
      ? input.doc
        ? { ...input.doc, id }
        : docFromLegacy({ ...input, id, name, cover: input.cover ? normalizeCover(id, input.cover) : undefined })
      : undefined
  const nextRecord: SiteExtensionRecord = {
    id,
    kind: input.kind,
    name: doc?.name ?? name,
    subject: (doc ? doc.subject : input.subject)?.trim() || null,
    author: (doc ? doc.author : input.author)?.trim() || input.author?.trim() || '',
    quietLine:
      (doc ? doc.description : input.quietLine)?.trim() ||
      input.quietLine?.trim() ||
      (input.kind === 'course' ? 'Interactive lessons.' : 'Workspace tool.'),
    enabled: input.serverId ? prev?.enabled ?? true : true,
    installedAt: prev?.installedAt ?? now,
    createdAt: input.createdAt ?? prev?.createdAt ?? now,
    origin:
      input.origin ??
      prev?.origin ??
      deriveCourseOrigin({
        id,
        isSample: Boolean(input.isSample),
        source: input.source ?? 'device',
        serverId: input.serverId ?? prev?.serverId,
      }),
    source: input.source ?? 'device',
    isSample: Boolean(input.isSample),
    brokenReason: input.brokenReason ?? null,
    ...(doc ? { doc } : {}),
    ...(input.serverId
      ? { serverId: input.serverId, serverVersion: input.serverVersion }
      : prev?.serverId && doc
        ? { serverId: prev.serverId, serverVersion: prev.serverVersion, pendingSave: true }
        : {}),
  }
  if (nextRecord.serverId) nextRecord.maker = input.maker ?? prev?.maker ?? null

  const nextList = prev
    ? existing.map(item => (item.id === id ? nextRecord : item))
    : [...existing, nextRecord]

  if (!writeInstalledExtensions(nextList, skipped)) {
    return { ok: false, error: "Couldn't save that item on this device." }
  }
  clearLeftLibrary(id)
  return { ok: true, record: nextRecord }
}

/** Keeps what the course server says about who a course belongs to. */
export function rememberMaker(serverId: string, maker: Maker | null): void {
  const snapshot = installedSnapshot()
  const item = snapshot?.records.find(record => record.serverId === serverId)
  if (!snapshot || !item || JSON.stringify(item.maker ?? null) === JSON.stringify(maker)) return
  writeInstalledExtensions(snapshot.records.map(record => (record === item ? { ...item, maker } : record)), snapshot.skipped)
}

/** Remembers the course server's id for a course saved to the person's account. */
export function acknowledgeSave(saved: SiteExtensionRecord, serverId: string, serverVersion: number): boolean {
  const snapshot = installedSnapshot()
  if (!snapshot) return false
  const { records: existing, skipped } = snapshot
  const item = existing.find(record => record.id === saved.id && record.installedAt === saved.installedAt)
  if (!item || !item.doc || item.serverId !== saved.serverId) return false
  const pendingSave = JSON.stringify(item.doc) !== JSON.stringify(saved.doc)
  return writeInstalledExtensions(
    existing.map(record => (record === item ? { ...item, serverId, serverVersion, pendingSave } : record)),
    skipped,
  )
}

function updateRecord(id: string, edit: (record: SiteExtensionRecord) => SiteExtensionRecord): boolean {
  const snapshot = installedSnapshot()
  if (!snapshot?.records.some(record => record.id === id)) return false
  return writeInstalledExtensions(
    snapshot.records.map(record => (record.id === id ? edit(record) : record)),
    snapshot.skipped,
  )
}

export function setSiteExtensionEnabled(id: string, enabled: boolean): boolean {
  return updateRecord(id, record => ({ ...record, enabled, brokenReason: enabled ? null : record.brokenReason }))
}

export function repairSiteExtension(id: string): boolean {
  return setSiteExtensionEnabled(id, true)
}

function dropRecord(id: string): boolean {
  const snapshot = installedSnapshot()
  if (!snapshot) return false
  const { records: existing, skipped } = snapshot
  const filtered = existing.filter(item => item.id !== id)
  if (filtered.length === existing.length) return false
  return writeInstalledExtensions(filtered, skipped)
}

/** The person takes a course out of the Library. Progress stays, and sync does not bring it back. */
export function removeSiteExtension(id: string): boolean {
  const wrote = dropRecord(id)
  if (wrote) markLeftLibrary(id)
  return wrote
}

/**
 * The account no longer has this course (removed on another device, or a server course its owner
 * removed or took this person off). The copy leaves the Library; progress stays, and the course
 * comes back if the account gets it again.
 */
export function forgetCourseCopy(id: string): boolean {
  return dropRecord(id)
}

function readIds(key: string): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string' && id.length > 0) : []
  } catch {
    return []
  }
}

function writeIds(key: string, ids: Iterable<string>): void {
  try {
    localStorage.setItem(key, JSON.stringify([...new Set(ids)]))
    emitSiteCoursesChanged()
  } catch {
    // Site data is blocked or full: the list stays as it was.
  }
}

/** Course ids the person took out of the Library. Progress stays. A sample can be added again. */
export function readLeftLibrary(): Set<string> {
  return new Set(readIds(SITE_LIBRARY_LEFT_KEY))
}

export function markLeftLibrary(id: string): void {
  const next = readLeftLibrary()
  if (next.has(id)) return
  next.add(id)
  writeIds(SITE_LIBRARY_LEFT_KEY, next)
}

export function clearLeftLibrary(id: string): void {
  const next = readLeftLibrary()
  if (!next.has(id)) return
  next.delete(id)
  writeIds(SITE_LIBRARY_LEFT_KEY, next)
}

export function readInstalledOrder(): string[] {
  return readIds(SITE_INSTALLED_ORDER_KEY)
}

function moveCourse(ids: readonly string[], from: number, to: number): string[] {
  const list = [...ids]
  if (from < 0 || to < 0 || to >= list.length || from === to) return list
  list.splice(to, 0, ...list.splice(from, 1))
  writeIds(SITE_INSTALLED_ORDER_KEY, list)
  return list
}

export function reorderInstalledCourse(currentIds: readonly string[], id: string, delta: -1 | 1): string[] {
  const from = currentIds.indexOf(id)
  return moveCourse(currentIds, from, from < 0 ? -1 : from + delta)
}

export function reorderInstalledCourseTo(currentIds: readonly string[], fromId: string, toId: string): string[] {
  return moveCourse(currentIds, currentIds.indexOf(fromId), currentIds.indexOf(toId))
}

export function resetSiteExtensionsForTest(): void {
  try {
    localStorage.removeItem(SITE_EXTENSIONS_STORAGE_KEY)
    localStorage.removeItem(SITE_LIBRARY_LEFT_KEY)
    localStorage.removeItem(SITE_INSTALLED_ORDER_KEY)
    clearUnifiedCourseState()
  } catch {
    // Ignore storage errors.
  }
}

/** Takes every course and all progress off this device. */
export function clearAllDeviceCoursesAndProgress(): void {
  try {
    localStorage.removeItem(SITE_EXTENSIONS_STORAGE_KEY)
  } catch {
    // Site data is blocked: there is nothing saved to remove.
  }
  clearUnifiedCourseState()
}
