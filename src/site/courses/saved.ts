// The courses on this device: what is saved in `syntax.site.extensions.v1`, the order they stand in, and the ones taken
// out of the Library. The key's name is older than the word "course" and never changes (olderShapes.test.ts).
import { logWarn } from '../core/log'
import { readJson, writeText } from '../core/storage/device'
import { setAside } from '../core/storage/setAside'
import { clearUnifiedCourseState, readAllCourseProgress, tellCoursesChanged } from './courseStateStore'
import { docFromLegacy, siteCourseFromDoc } from './fromDoc'
import { SYNTAX_MAKER, type Maker } from './maker'
import { syntaxCourse } from './realCourses'
import type { CourseOrigin, SavedCourse, SiteCourse, SiteCourseCover, SiteCourseLesson, SiteCourseProgress } from './types'
import type { CourseDoc } from '@syntax-platform/course'

export const SAVED_COURSES_KEY = 'syntax.site.extensions.v1'
const SITE_LIBRARY_LEFT_KEY = 'syntax.site.library-left.v1'
const SITE_INSTALLED_ORDER_KEY = 'syntax.installed.order.v1'

const courseId = (raw: string) =>
  raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)

function isSavedCourse(value: unknown): value is SavedCourse {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const rec = value as Record<string, unknown>
  return (
    typeof rec.id === 'string' &&
    rec.id.length > 0 &&
    rec.kind === 'course' &&
    typeof rec.name === 'string' &&
    rec.name.length > 0 &&
    typeof rec.enabled === 'boolean' &&
    typeof rec.installedAt === 'number' &&
    readableCourse(value as SavedCourse)
  )
}

function readableCourse(record: SavedCourse): boolean {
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

/**
 * The saved courses `here` with those of another browser copy, `there`, added. Writes nothing. A course the account holds
 * comes from there, so an old copy never brings back one that was deleted since, and neither does one taken out of the Library.
 */
export function mergedCoursesText(here: string, there: string): string {
  const [mine, others] = [here, there].map(text => JSON.parse(text) as Partial<SavedCourse>[])
  const [ids, left] = [new Set(mine!.map(course => course.id)), readLeftLibrary()]
  const added = others!.filter(({ id, serverId, pendingSave }) => id && !ids.has(id) && !left.has(id) && (!serverId || pendingSave))
  return JSON.stringify([...mine!, ...added])
}

interface Installed {
  records: SavedCourse[]
  /** What this build does not show, a tool from an older Syntax or a record it cannot read, kept as it is. */
  skipped: unknown[]
}

/** The last read, good for as long as the saved text is the same. A record is replaced, never changed in place. */
let lastInstalled: (Installed & { raw: string }) | null = null

function installedSnapshot(): Installed | null {
  try {
    const raw = localStorage.getItem(SAVED_COURSES_KEY) ?? '[]'
    if (raw === lastInstalled?.raw) return lastInstalled
    const parsed: unknown = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      const records: SavedCourse[] = []
      const skipped: unknown[] = []
      for (const item of parsed) (isSavedCourse(item) ? records : skipped).push(item)
      lastInstalled = { raw, records, skipped }
      return lastInstalled
    }
  } catch {
    // Not JSON. Handled below with a list of the wrong shape.
  }
  if (setAside(SAVED_COURSES_KEY)) return { records: [], skipped: [] }
  logWarn('courses', 'courses.read_failed', 'Your courses could not be read. Reopen Syntax and try again.')
  return null
}

export function readSavedCourses(): SavedCourse[] {
  return installedSnapshot()?.records ?? []
}

export const findSavedCourse = (id: string) => readSavedCourses().find(record => record.id === id)

export const findSavedCourseByServerId = (serverId: string) => readSavedCourses().find(record => record.serverId === serverId)

export const savedCourseIds = () => new Set(readSavedCourses().map(record => record.id))

function writeSavedCourses(records: SavedCourse[], skipped: unknown[]): boolean {
  try {
    const raw = JSON.stringify([...records, ...skipped])
    localStorage.setItem(SAVED_COURSES_KEY, raw)
    lastInstalled = { raw, records, skipped }
    tellCoursesChanged()
    return true
  } catch {
    return false
  }
}

export interface CourseToSave {
  id: string
  name: string
  /** Given, the name, words, picture and lessons all come from it, and the fields below only fill what it leaves out. */
  doc?: CourseDoc
  subject?: string | null
  author?: string
  quietLine?: string
  cover?: SiteCourseCover
  lessons?: readonly SiteCourseLesson[]
  source?: SavedCourse['source']
  isSample?: boolean
  createdAt?: number
  /** When it was made or added, when that was before it came to this device. Not given, it is now. */
  addedAt?: number
  origin?: CourseOrigin
  brokenReason?: string | null
  /** The course's id on the course server, when it came from there. */
  serverId?: string
  serverVersion?: number
  /** The account the server says it belongs to. */
  maker?: Maker | null
}

/** Adds a course to this device's Library, or replaces the one with its id. */
export function saveCourse(input: CourseToSave): { ok: true; record: SavedCourse } | { ok: false; error: string } {
  const id = courseId(input.id)
  const name = input.name.trim()
  if (!id || !name) return { ok: false, error: 'Missing course name or identifier.' }

  const snapshot = installedSnapshot()
  if (!snapshot) return { ok: false, error: 'Your courses could not be read. Reopen Syntax and try again.' }
  const now = Date.now()
  const prev = snapshot.records.find(item => item.id === id)
  // A course is stored as its document and nothing else: every screen works its course out from it.
  const doc = input.doc ? { ...input.doc, id } : docFromLegacy({ ...input, id, name })
  const record: SavedCourse = {
    id,
    kind: 'course',
    name: doc.name,
    subject: doc.subject?.trim() || null,
    author: doc.author?.trim() || input.author?.trim() || '',
    quietLine: doc.description?.trim() || input.quietLine?.trim() || 'Interactive lessons.',
    enabled: input.serverId ? prev?.enabled ?? true : true,
    installedAt: prev?.installedAt ?? Math.min(input.addedAt ?? now, now),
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
    doc,
    ...(input.serverId
      ? { serverId: input.serverId, serverVersion: input.serverVersion }
      : prev?.serverId
        ? { serverId: prev.serverId, serverVersion: prev.serverVersion, pendingSave: true }
        : {}),
  }
  if (record.serverId) record.maker = input.maker ?? prev?.maker ?? null

  const records = prev ? snapshot.records.map(item => (item === prev ? record : item)) : [...snapshot.records, record]
  if (!writeSavedCourses(records, snapshot.skipped)) return { ok: false, error: "Couldn't save that course on this device." }
  clearLeftLibrary(id)
  return { ok: true, record }
}

/** Keeps what the course server says about who a course belongs to. */
export function rememberMaker(serverId: string, maker: Maker | null): void {
  const snapshot = installedSnapshot()
  const item = snapshot?.records.find(record => record.serverId === serverId)
  if (!snapshot || !item || JSON.stringify(item.maker ?? null) === JSON.stringify(maker)) return
  writeSavedCourses(snapshot.records.map(record => (record === item ? { ...item, maker } : record)), snapshot.skipped)
}

/** Remembers the course server's id for a course saved to the person's account. */
export function acknowledgeSave(saved: SavedCourse, serverId: string, serverVersion: number): boolean {
  const snapshot = installedSnapshot()
  if (!snapshot) return false
  const { records: existing, skipped } = snapshot
  const item = existing.find(record => record.id === saved.id && record.installedAt === saved.installedAt)
  if (!item || !item.doc || item.serverId !== saved.serverId) return false
  const pendingSave = JSON.stringify(item.doc) !== JSON.stringify(saved.doc)
  return writeSavedCourses(
    existing.map(record => (record === item ? { ...item, serverId, serverVersion, pendingSave } : record)),
    skipped,
  )
}

function updateRecord(id: string, edit: (record: SavedCourse) => SavedCourse): boolean {
  const snapshot = installedSnapshot()
  if (!snapshot?.records.some(record => record.id === id)) return false
  return writeSavedCourses(
    snapshot.records.map(record => (record.id === id ? edit(record) : record)),
    snapshot.skipped,
  )
}

/** Turning a course on also puts right one that stopped working. */
export function setCourseEnabled(id: string, enabled: boolean): boolean {
  return updateRecord(id, record => ({ ...record, enabled, brokenReason: enabled ? null : record.brokenReason }))
}

/** The person takes a course out of the Library. Progress stays, and sync does not bring it back. */
export function removeCourse(id: string): boolean {
  const wrote = forgetCourseCopy(id)
  if (wrote) markLeftLibrary(id)
  return wrote
}

/**
 * The account no longer has this course (removed on another device, or a server course its owner
 * removed or took this person off). The copy leaves the Library; progress stays, and the course
 * comes back if the account gets it again.
 */
export function forgetCourseCopy(id: string): boolean {
  const snapshot = installedSnapshot()
  if (!snapshot?.records.some(record => record.id === id)) return false
  return writeSavedCourses(snapshot.records.filter(record => record.id !== id), snapshot.skipped)
}

function readIds(key: string): string[] {
  const saved = readJson(key)
  return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string' && id.length > 0) : []
}

function writeIds(key: string, ids: Iterable<string>): void {
  if (writeText(key, JSON.stringify([...new Set(ids)]))) tellCoursesChanged()
}

/** Course ids the person took out of the Library. Progress stays. A sample can be added again. */
export function readLeftLibrary(): Set<string> {
  return new Set(readIds(SITE_LIBRARY_LEFT_KEY))
}

/** Takes courses out of the Library. Their progress stays, and so do the courses. */
export function markLeftLibrary(...ids: string[]): void {
  const left = readLeftLibrary()
  if (ids.some(id => !left.has(id))) writeIds(SITE_LIBRARY_LEFT_KEY, [...left, ...ids])
}

export function clearLeftLibrary(...ids: string[]): void {
  const left = readLeftLibrary()
  if (ids.some(id => left.has(id))) writeIds(SITE_LIBRARY_LEFT_KEY, [...left].filter(id => !ids.includes(id)))
}

export function readInstalledOrder(): string[] {
  return readIds(SITE_INSTALLED_ORDER_KEY)
}

/** Moves the course at one place in the list to another. */
export function moveCourse(ids: readonly string[], from: number, to: number): void {
  if (from < 0 || to < 0 || to >= ids.length || from === to) return
  const list = [...ids]
  list.splice(to, 0, ...list.splice(from, 1))
  writeIds(SITE_INSTALLED_ORDER_KEY, list)
}

export function resetSiteExtensionsForTest(): void {
  writeText(SITE_LIBRARY_LEFT_KEY, null)
  writeText(SITE_INSTALLED_ORDER_KEY, null)
  clearAllDeviceCoursesAndProgress()
}

/** Takes every course and all progress off this device. */
export function clearAllDeviceCoursesAndProgress(): void {
  writeText(SAVED_COURSES_KEY, null)
  clearUnifiedCourseState()
}

/** The saved progress of a course as it is today: only lessons it still has count, and it is finished when all of them are. */
export function progressIn(lessons: readonly { id: string }[], saved: SiteCourseProgress | undefined): SiteCourseProgress {
  const current = new Set(lessons.map(lesson => lesson.id))
  const completedLessonIds = (saved?.completedLessonIds ?? []).filter(id => current.has(id))
  const complete = current.size > 0 && completedLessonIds.length === current.size
  const lastOpenedAt = saved?.lastOpenedAt ?? null
  return {
    completedLessonIds,
    lastOpenedLessonId: saved?.lastOpenedLessonId ?? null,
    lastOpenedAt,
    lastPlayedAt: saved?.lastPlayedAt ?? null,
    finishedAt: complete ? saved?.finishedAt ?? lastOpenedAt : null,
  }
}

/** How many lessons a finished course has got since. None once it has been opened again. */
function newLessonsIn(lessons: readonly { id: string }[], saved: SiteCourseProgress | undefined): number {
  if (!saved?.finishedAt || (saved.lastPlayedAt ?? saved.lastOpenedAt ?? 0) > saved.finishedAt) return 0
  return lessons.length - progressIn(lessons, saved).completedLessonIds.length
}

/**
 * The course a saved record stands for. Syntax's own courses always read the current file, so fixes reach learners who
 * added them earlier. Every other course reads its document, or what was saved before documents were.
 */
export function savedToSiteCourse(
  record: SavedCourse,
  progressMap: Record<string, SiteCourseProgress> = readAllCourseProgress(),
): SiteCourse {
  const official = syntaxCourse(record.id)
  const doc = official ?? record.doc ?? docFromLegacy(record)
  return siteCourseFromDoc(doc, {
    ...(official ? { maker: SYNTAX_MAKER } : { maker: record.maker, author: record.author, quietLine: record.quietLine }),
    progress: progressIn(doc.lessons, progressMap[record.id]),
    newLessons: newLessonsIn(doc.lessons, progressMap[record.id]),
    addedAt: record.installedAt,
    createdAt: record.createdAt ?? record.installedAt,
    origin: official ? 'builtin' : deriveCourseOrigin(record),
    enabled: record.enabled,
    isSample: record.isSample || Boolean(official),
  })
}

/** Derives a course's origin from its extension record so Library and Home can prioritize cleanly. */
export function deriveCourseOrigin(
  record: Pick<SavedCourse, 'id' | 'origin' | 'isSample' | 'source' | 'serverId'>,
): CourseOrigin {
  if (record.origin) return record.origin
  if (record.isSample || record.source === 'sample' || syntaxCourse(record.id)) return 'builtin'
  if (record.source === 'link') return 'community'
  if (record.serverId) return 'madeWithAi'
  return 'imported'
}
