import { logWarn } from '../core/log'
import { setAside } from '../core/storage/setAside'
import { checkCourse, upgradeCourse, type CourseDoc } from '@syntax-platform/course'
import { docFromLegacy } from './fromDoc'
import { siteCourseKinds } from '../course/kinds'
import { resolveSharedCourseCoverStyle } from '../components/courseColors'
import type { CourseArtKind, CourseCoverHue } from '../library/libraryModel'
import { recordCourseOpened as recordActivityCourseOpened, recordLessonFinish } from './activityStore'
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

function normalizeLessons(raw: unknown): SiteCourseLesson[] {
  if (!Array.isArray(raw)) return []
  const lessons: SiteCourseLesson[] = []
  const seen = new Set<string>()
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i]
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const rawName =
      typeof rec.name === 'string'
        ? rec.name.trim()
        : typeof rec.title === 'string'
          ? rec.title.trim()
          : ''
    if (!rawName) continue
    const rawId = typeof rec.id === 'string' ? sanitizeId(rec.id) : `lesson-${i + 1}`
    if (!rawId || seen.has(rawId)) continue
    seen.add(rawId)
    lessons.push({ id: rawId, name: rawName })
  }
  return lessons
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
    author: (doc ? doc.author : input.author)?.trim() || input.author?.trim() || 'Syntax',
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

  const nextList = prev
    ? existing.map(item => (item.id === id ? nextRecord : item))
    : [...existing, nextRecord]

  if (!writeInstalledExtensions(nextList, skipped)) {
    return { ok: false, error: "Couldn't save that item on this device." }
  }
  clearLeftLibrary(id)
  return { ok: true, record: nextRecord }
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

export function removeSiteExtension(id: string): boolean {
  const snapshot = installedSnapshot()
  if (!snapshot) return false
  const { records: existing, skipped } = snapshot
  const filtered = existing.filter(item => item.id !== id)
  if (filtered.length === existing.length) return false
  const wrote = writeInstalledExtensions(filtered, skipped)
  if (wrote) markLeftLibrary(id)
  return wrote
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
  recordActivityCourseOpened(trimmed, lessonId)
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
  /** For a course, its document: the checked file, or one made from an older file's names and lessons. */
  doc?: CourseDoc
}

export type ParseExtensionResult =
  | { ok: true; draft: ParsedExtensionDraft }
  | { ok: false; errors: string[] }

function checkCourseFile(obj: Record<string, unknown>): { ok: true; lessons: SiteCourseLesson[]; doc: CourseDoc } | { ok: false; errors: string[] } {
  const upgraded = upgradeCourse(obj)
  const result = checkCourse(upgraded.input, siteCourseKinds)
  if (!result.ok) {
    return { ok: false, errors: result.problems.slice(0, 8).map(problem => `${problem.at}: ${problem.message}`) }
  }
  return {
    ok: true,
    doc: result.course,
    lessons: result.course.lessons,
  }
}

export function validateExtensionPayload(raw: unknown): ParseExtensionResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['Expected a JSON object.'] }
  }
  const obj = raw as Record<string, unknown>
  const rawId = typeof obj.id === 'string' ? sanitizeId(obj.id) : ''
  const rawName = typeof obj.name === 'string' ? obj.name.trim() : ''
  const rawKind = obj.kind
  const kind: SiteExtensionKind | null =
    rawKind === 'course'
      ? 'course'
      : rawKind === 'tool' || rawKind === 'plugin' || rawKind === 'embedded-plugin'
        ? 'tool'
        : null

  const errors: string[] = []
  if (!rawId) errors.push('Missing id.')
  if (!rawName) errors.push('Missing name.')
  if (!kind) errors.push('Expected kind to be "course" or "tool".')
  if (errors.length > 0 || !kind) {
    return { ok: false, errors }
  }

  let author = 'Syntax'
  if (typeof obj.author === 'string' && obj.author.trim()) {
    author = obj.author.trim()
  } else if (obj.author && typeof obj.author === 'object') {
    const authObj = obj.author as Record<string, unknown>
    if (typeof authObj.displayName === 'string' && authObj.displayName.trim()) {
      author = authObj.displayName.trim()
    }
  }

  const subject =
    typeof obj.subject === 'string' && obj.subject.trim()
      ? obj.subject.trim()
      : Array.isArray(obj.tags) && typeof obj.tags[0] === 'string' && obj.tags[0].trim()
        ? obj.tags[0].trim()
        : null

  const quietLine =
    typeof obj.quietLine === 'string' && obj.quietLine.trim()
      ? obj.quietLine.trim()
      : typeof obj.tagline === 'string' && obj.tagline.trim()
        ? obj.tagline.trim()
        : typeof obj.description === 'string' && obj.description.trim()
          ? obj.description.trim()
          : kind === 'course'
            ? 'Interactive lessons on this device.'
            : 'Tool for Syntax.'

  const accentColor = typeof obj.accentColor === 'string' ? obj.accentColor : undefined
  const coverCandidate =
    obj.cover && typeof obj.cover === 'object' ? (obj.cover as Partial<SiteCourseCover>) : undefined

  let lessons = kind === 'course' ? normalizeLessons(obj.lessons) : undefined
  let doc: CourseDoc | undefined
  // A course file in the course core's format (it names its schemaVersion) is read by the core:
  // older exports are upgraded, and every problem comes back with where it is and what to write.
  if (kind === 'course' && obj.schemaVersion !== undefined) {
    const checked = checkCourseFile(obj)
    if (!checked.ok) return { ok: false, errors: checked.errors }
    lessons = checked.lessons
    doc = checked.doc
  }
  const cover = kind === 'course' ? normalizeCover(rawId, coverCandidate, accentColor) : undefined
  const draftLessons =
    kind === 'course'
      ? lessons && lessons.length > 0
        ? lessons
        : [{ id: 'lesson-1', name: `${rawName} basics` }]
      : undefined
  if (kind === 'course' && !doc) {
    doc = docFromLegacy({ id: rawId, name: rawName, subject, author, quietLine, cover, lessons: draftLessons })
  }

  return {
    ok: true,
    draft: {
      id: rawId,
      kind,
      name: rawName,
      subject,
      author,
      quietLine,
      cover,
      lessons: draftLessons,
      ...(doc ? { doc } : {}),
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
