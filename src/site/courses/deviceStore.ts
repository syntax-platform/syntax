import { logWarn } from '../core/log'
import { setAside } from '../core/storage/setAside'
import { checkCourse, upgradeCourse, type CourseDoc } from '@syntax-platform/course'
import { docFromLegacy } from './fromDoc'
import { makerName, type Maker } from './maker'
import { siteCourseKinds } from '../course/kinds'
import { resolveSharedCourseCoverStyle } from '../components/courseColors'
import type { CourseArtKind, CourseCoverHue } from '../library/libraryModel'
import { recordFirstLessonDay, recordLessonFinish } from './activityStore'
import type {
  SiteCourseCover,
  SiteCourseLesson,
  SiteCourseProgress,
  SiteExtensionKind,
  SiteExtensionRecord,
} from './types'

export const SITE_EXTENSIONS_STORAGE_KEY = 'syntax.site.extensions.v1'
export const LESSON_DRAFTS = 'syntax.lesson.loop.v1'
export const SITE_PROGRESS_STORAGE_KEY = 'syntax.site.progress.v1'
export const SITE_LIBRARY_LEFT_KEY = 'syntax.site.library-left.v1'
export const SITE_INSTALLED_ORDER_KEY = 'syntax.installed.order.v1'
export const SITE_COURSES_EVENT = 'syntax:site-courses-changed'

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

function sanitizeId(raw: string): string {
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

function installedSnapshot() {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SITE_EXTENSIONS_STORAGE_KEY) ?? '[]')
    if (Array.isArray(parsed)) return { records: parsed.filter(isStoredExtension), skipped: parsed.filter(item => !isStoredExtension(item)) }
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
    localStorage.setItem(SITE_EXTENSIONS_STORAGE_KEY, JSON.stringify([...records, ...skipped]))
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
  item.maker = maker
  writeInstalledExtensions(snapshot.records, snapshot.skipped)
}

/** Remembers the course server's id for a course saved to the person's account. */
export function acknowledgeSave(saved: SiteExtensionRecord, serverId: string, serverVersion: number): boolean {
  const snapshot = installedSnapshot()
  if (!snapshot) return false
  const { records: existing, skipped } = snapshot
  const item = existing.find(record => record.id === saved.id && record.installedAt === saved.installedAt)
  if (!item || !item.doc || item.serverId !== saved.serverId) return false
  item.serverId = serverId
  item.serverVersion = serverVersion
  item.pendingSave = JSON.stringify(item.doc) !== JSON.stringify(saved.doc)
  return writeInstalledExtensions(existing, skipped)
}

export function setSiteExtensionEnabled(id: string, enabled: boolean): boolean {
  const snapshot = installedSnapshot()
  if (!snapshot) return false
  const { records: existing, skipped } = snapshot
  if (!existing.some(item => item.id === id)) return false
  const next = existing.map(item =>
    item.id === id
      ? {
          ...item,
          enabled,
          brokenReason: enabled ? null : item.brokenReason,
        }
      : item,
  )
  return writeInstalledExtensions(next, skipped)
}

export function repairSiteExtension(id: string): boolean {
  const snapshot = installedSnapshot()
  if (!snapshot) return false
  const { records: existing, skipped } = snapshot
  if (!existing.some(item => item.id === id)) return false
  const next = existing.map(item =>
    item.id === id ? { ...item, enabled: true, brokenReason: null } : item,
  )
  return writeInstalledExtensions(next, skipped)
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

/** Course ids the person took out of the Library. Progress stays. A sample can be added again. */
export function readLeftLibrary(): Set<string> {
  try {
    const raw = localStorage.getItem(SITE_LIBRARY_LEFT_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((id): id is string => typeof id === 'string' && id.length > 0))
  } catch {
    return new Set()
  }
}

export function markLeftLibrary(id: string): void {
  const next = readLeftLibrary()
  if (next.has(id)) return
  next.add(id)
  writeLeftLibrary(next)
}

export function clearLeftLibrary(id: string): void {
  const next = readLeftLibrary()
  if (!next.has(id)) return
  next.delete(id)
  writeLeftLibrary(next)
}

function writeLeftLibrary(ids: Set<string>): void {
  try {
    localStorage.setItem(SITE_LIBRARY_LEFT_KEY, JSON.stringify([...ids]))
    emitSiteCoursesChanged()
  } catch {
    // Ignore storage errors.
  }
}

export function readInstalledOrder(): string[] {
  try {
    const raw = localStorage.getItem(SITE_INSTALLED_ORDER_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((id): id is string => typeof id === 'string' && id.length > 0)
  } catch {
    return []
  }
}

export function writeInstalledOrder(ids: readonly string[]): boolean {
  try {
    const unique = Array.from(new Set(ids.filter(id => typeof id === 'string' && id.length > 0)))
    localStorage.setItem(SITE_INSTALLED_ORDER_KEY, JSON.stringify(unique))
    emitSiteCoursesChanged()
    return true
  } catch {
    return false
  }
}

export function reorderInstalledCourse(currentIds: readonly string[], id: string, delta: -1 | 1): string[] {
  const list = [...currentIds]
  const index = list.indexOf(id)
  if (index < 0) return list
  const nextIndex = index + delta
  if (nextIndex < 0 || nextIndex >= list.length) return list
  const [moved] = list.splice(index, 1)
  list.splice(nextIndex, 0, moved!)
  writeInstalledOrder(list)
  return list
}

export function reorderInstalledCourseTo(
  currentIds: readonly string[],
  fromId: string,
  toId: string,
): string[] {
  if (fromId === toId) return [...currentIds]
  const list = [...currentIds]
  const fromIdx = list.indexOf(fromId)
  const toIdx = list.indexOf(toId)
  if (fromIdx < 0 || toIdx < 0) return list
  const [moved] = list.splice(fromIdx, 1)
  list.splice(toIdx, 0, moved!)
  writeInstalledOrder(list)
  return list
}

export function resetSiteExtensionsForTest(): void {
  try {
    localStorage.removeItem(SITE_EXTENSIONS_STORAGE_KEY)
    localStorage.removeItem(SITE_PROGRESS_STORAGE_KEY)
    localStorage.removeItem(LESSON_DRAFTS)
    localStorage.removeItem(SITE_LIBRARY_LEFT_KEY)
    localStorage.removeItem(SITE_INSTALLED_ORDER_KEY)
    emitSiteCoursesChanged()
  } catch {
    // Ignore storage errors.
  }
}

export function readAllCourseProgress(): Record<string, SiteCourseProgress> {
  return progressSnapshot() ?? Object.create(null)
}

function progressSnapshot(): Record<string, SiteCourseProgress> | null {
  const out: Record<string, SiteCourseProgress> = Object.create(null)
  try {
    const raw = localStorage.getItem(SITE_PROGRESS_STORAGE_KEY)
    if (raw === null) return out
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw Error('Unreadable progress')
    for (const [courseId, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!val || typeof val !== 'object' || Array.isArray(val)) continue
      const rec = val as Record<string, unknown>
      const completedLessonIds = Array.isArray(rec.completedLessonIds)
        ? rec.completedLessonIds.filter((x): x is string => typeof x === 'string' && x.length > 0)
        : []
      out[courseId] = {
        completedLessonIds: Array.from(new Set(completedLessonIds)),
        lastOpenedLessonId:
          typeof rec.lastOpenedLessonId === 'string' ? rec.lastOpenedLessonId : null,
        lastOpenedAt:
          typeof rec.lastOpenedAt === 'number' && Number.isFinite(rec.lastOpenedAt)
            ? rec.lastOpenedAt
            : null,
        finishedAt:
          typeof rec.finishedAt === 'number' && Number.isFinite(rec.finishedAt)
            ? rec.finishedAt
            : null,
      }
    }
    return out
  } catch {
    if (setAside(SITE_PROGRESS_STORAGE_KEY)) return Object.create(null)
    logWarn('courses', 'courses.progress_unreadable', 'Your progress could not be read. Reopen Syntax and try again.')
    return null
  }
}

function writeAllCourseProgress(map: Record<string, SiteCourseProgress>): boolean {
  try {
    localStorage.setItem(SITE_PROGRESS_STORAGE_KEY, JSON.stringify(map))
    emitSiteCoursesChanged()
    return true
  } catch {
    logWarn('courses', 'courses.progress_write_failed', 'Could not save course progress. Check the space on this device and try again.')
    return false
  }
}

export function readCourseProgress(courseId: string): SiteCourseProgress {
  const map = readAllCourseProgress()
  return (
    map[courseId] ?? {
      completedLessonIds: [],
      lastOpenedLessonId: null,
      lastOpenedAt: null,
      finishedAt: null,
    }
  )
}

export function recordCourseProgressOpened(courseId: string, lessonId?: string): void {
  const trimmed = courseId.trim()
  if (!trimmed) return
  const map = progressSnapshot()
  if (!map) return
  const prev = map[trimmed] ?? {
    completedLessonIds: [],
    lastOpenedLessonId: null,
    lastOpenedAt: null,
    finishedAt: null,
  }
  map[trimmed] = {
    ...prev,
    lastOpenedLessonId: lessonId ?? prev.lastOpenedLessonId,
    lastOpenedAt: Date.now(),
  }
  writeAllCourseProgress(map)
  recordFirstLessonDay()
}

export function markCourseLessonFinished(
  courseId: string,
  lessonId: string,
  totalLessons: number,
  localDay?: string,
): boolean {
  const trimmedCourse = courseId.trim()
  const trimmedLesson = lessonId.trim()
  if (!trimmedCourse || !trimmedLesson) return false
  const map = progressSnapshot()
  if (!map) return false
  const prev = map[trimmedCourse] ?? {
    completedLessonIds: [],
    lastOpenedLessonId: null,
    lastOpenedAt: null,
    finishedAt: null,
  }
  const completed = Array.from(new Set([...prev.completedLessonIds, trimmedLesson]))
  const now = Date.now()
  const isFinished = totalLessons > 0 && completed.length >= totalLessons
  map[trimmedCourse] = {
    completedLessonIds: completed,
    lastOpenedLessonId: trimmedLesson,
    lastOpenedAt: now,
    finishedAt: isFinished ? (prev.finishedAt ?? now) : prev.finishedAt,
  }
  if (!writeAllCourseProgress(map)) return false
  recordLessonFinish({ courseId: trimmedCourse, lessonId: trimmedLesson, localDay })
  return true
}

export function deleteCourseProgress(courseId: string): boolean {
  const map = progressSnapshot()
  if (!map) return false
  delete map[courseId]
  try {
    const raw = localStorage.getItem(LESSON_DRAFTS)
    if (raw === null) return writeAllCourseProgress(map)
    const drafts = JSON.parse(raw)
    if (!drafts || typeof drafts !== 'object' || Array.isArray(drafts)) return false
    const keys = Object.keys(drafts).filter(key => key.startsWith(courseId + '/'))
    if (!keys.length) return writeAllCourseProgress(map)
    for (const key of keys) delete drafts[key]
    // Publish the course change only once both records agree.
    localStorage.setItem(LESSON_DRAFTS, JSON.stringify(drafts))
    if (writeAllCourseProgress(map)) return true
    localStorage.setItem(LESSON_DRAFTS, raw)
    return false
  } catch {
    return false
  }
}

export function mergeRemoteCourseProgress(
  remoteMap: Record<
    string,
    {
      completedLessonIds: string[]
      lastOpenedLessonId?: string | null
      lastOpenedAt?: number | null
      finishedAt?: number | null
    }
  >,
): void {
  const local = progressSnapshot()
  if (!local) return
  let changed = false

  for (const [courseId, remote] of Object.entries(remoteMap)) {
    const prev = local[courseId]
    const prevIds = prev?.completedLessonIds ?? []
    const combinedIds = Array.from(new Set([...prevIds, ...remote.completedLessonIds]))
    const remoteOpenedAt = remote.lastOpenedAt ?? null
    const localOpenedAt = prev?.lastOpenedAt ?? null
    const useRemoteOpened =
      remoteOpenedAt !== null && (localOpenedAt === null || remoteOpenedAt > localOpenedAt)
    const nextOpenedAt = useRemoteOpened ? remoteOpenedAt : localOpenedAt
    const nextOpenedLessonId = (useRemoteOpened ? remote : prev)?.lastOpenedLessonId ?? null
    const nextFinishedAt =
      prev?.finishedAt !== undefined && prev?.finishedAt !== null
        ? prev.finishedAt
        : (remote.finishedAt ?? null)

    const nextEntry: SiteCourseProgress = {
      completedLessonIds: combinedIds,
      lastOpenedLessonId: nextOpenedLessonId,
      lastOpenedAt: nextOpenedAt,
      finishedAt: nextFinishedAt,
    }

    if (
      !prev ||
      prev.completedLessonIds.length !== nextEntry.completedLessonIds.length ||
      prev.lastOpenedAt !== nextEntry.lastOpenedAt ||
      prev.lastOpenedLessonId !== nextEntry.lastOpenedLessonId ||
      prev.finishedAt !== nextEntry.finishedAt
    ) {
      local[courseId] = nextEntry
      changed = true
    }
  }

  if (changed) {
    writeAllCourseProgress(local)
  }
}

export function clearAllDeviceCoursesAndProgress(): void {
  try {
    localStorage.removeItem(SITE_EXTENSIONS_STORAGE_KEY)
    localStorage.removeItem(SITE_PROGRESS_STORAGE_KEY)
    localStorage.removeItem(LESSON_DRAFTS)
    emitSiteCoursesChanged()
  } catch {
    // Ignore storage errors.
  }
}

export interface ParsedExtensionDraft {
  id: string
  kind: SiteExtensionKind
  name: string
  subject: string | null
  author: string
  quietLine: string
  cover?: SiteCourseCover
  lessons?: SiteCourseLesson[]
  /** For a course, its checked document. */
  doc?: CourseDoc
}

export type ParseExtensionResult =
  | { ok: true; draft: ParsedExtensionDraft }
  | { ok: false; errors: string[] }

/**
 * A file a person adds. A course is read by the course core like every other course: older course
 * files are upgraded, and every problem comes back with where it is and what to write. A tool says
 * `"kind": "tool"` and needs only an id and a name.
 */
export function validateExtensionPayload(raw: unknown): ParseExtensionResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['Expected a JSON object.'] }
  }
  const obj = raw as Record<string, unknown>
  const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null)
  if (obj.kind === 'tool') {
    const id = typeof obj.id === 'string' ? sanitizeId(obj.id) : ''
    const name = text(obj.name)
    if (!id || !name) return { ok: false, errors: [...(id ? [] : ['Missing id.']), ...(name ? [] : ['Missing name.'])] }
    return {
      ok: true,
      draft: { id, kind: 'tool', name, subject: text(obj.subject), author: makerName(null, text(obj.author)), quietLine: text(obj.description) ?? 'Tool for Syntax.' },
    }
  }
  const checked = checkCourse(upgradeCourse(obj).input, siteCourseKinds)
  if (!checked.ok) {
    return { ok: false, errors: checked.problems.slice(0, 8).map(problem => `${problem.at}: ${problem.message}`) }
  }
  const doc = checked.course
  return {
    ok: true,
    draft: {
      id: doc.id,
      kind: 'course',
      name: doc.name,
      subject: doc.subject ?? null,
      author: makerName(null, doc.author),
      quietLine: doc.description ?? 'Interactive lessons on this device.',
      lessons: doc.lessons,
      doc,
    },
  }
}

export async function parseExtensionFile(file: File): Promise<ParseExtensionResult> {
  try {
    const text = await file.text()
    const parsed = JSON.parse(text) as unknown
    return validateExtensionPayload(parsed)
  } catch {
    return { ok: false, errors: ['File could not be parsed as JSON.'] }
  }
}
