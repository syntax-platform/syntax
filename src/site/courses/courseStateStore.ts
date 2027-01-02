// The one saved record of what a learner did: progress, when each course was last played, the diary of finishes, and
// the place inside each lesson. It lives in `syntax.course.state.v1` and nowhere else.
import { logWarn } from '../core/log'
import { writeText } from '../core/storage/device'
import { setAside } from '../core/storage/setAside'
import { DAY_KEY_RE, toLocalDayKey } from './days'
import type { SiteCourseProgress } from './types'

export const COURSE_STATE_STORAGE_KEY = 'syntax.course.state.v1'
/** Something this person has or did changed on this device. Every screen reads again from here (index.ts). */
export const SITE_COURSES_EVENT = 'syntax:site-courses-changed'

export interface LessonFinishRecord {
  courseId: string
  lessonId: string
  /** Device local calendar date in YYYY-MM-DD format at the time of finish. */
  localDay: string
}

export interface UnifiedCourseState {
  version: 1
  progress: Record<string, SiteCourseProgress>
  activity: LessonFinishRecord[]
  lessonDrafts: Record<string, unknown>
  firstLessonDay: string | null
  clearedCourses?: Record<string, number>
}

/** A day of room for clocks and time zones. A time further ahead than this came from a device whose clock is wrong. */
const CLOCK_ROOM_MS = 24 * 60 * 60 * 1000

export function lessonActivityRecordKey(record: LessonFinishRecord): string {
  return `${record.courseId}::${record.lessonId}::${record.localDay}`
}

function emptyProgress(): SiteCourseProgress {
  return {
    completedLessonIds: [],
    lastOpenedLessonId: null,
    lastOpenedAt: null,
    lastPlayedAt: null,
    finishedAt: null,
  }
}

function emptyState(): UnifiedCourseState {
  return {
    version: 1,
    progress: Object.create(null),
    activity: [],
    lessonDrafts: Object.create(null),
    firstLessonDay: null,
  }
}

type Fields = Record<string, unknown>

function fieldsOf(value: unknown): Fields | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Fields) : null
}

/** A copy with no prototype, so a course named `constructor` is a course like any other. */
function plainMap<T>(from: Record<string, T>): Record<string, T> {
  return Object.assign(Object.create(null) as Record<string, T>, from)
}

function isValidActivityRecord(value: unknown): value is LessonFinishRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const rec = value as Record<string, unknown>
  return (
    typeof rec.courseId === 'string' &&
    rec.courseId.length > 0 &&
    typeof rec.lessonId === 'string' &&
    rec.lessonId.length > 0 &&
    typeof rec.localDay === 'string' &&
    DAY_KEY_RE.test(rec.localDay)
  )
}

export function deduplicateActivity(records: readonly LessonFinishRecord[]): LessonFinishRecord[] {
  const map = new Map<string, LessonFinishRecord>()
  for (const rec of records) {
    if (!isValidActivityRecord(rec)) continue
    map.set(lessonActivityRecordKey(rec), {
      courseId: rec.courseId,
      lessonId: rec.lessonId,
      localDay: rec.localDay,
    })
  }
  return Array.from(map.values())
}

function parseProgressEntry(val: unknown): SiteCourseProgress | null {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return null
  const rec = val as Record<string, unknown>
  const completedLessonIds = Array.isArray(rec.completedLessonIds)
    ? Array.from(
        new Set(
          rec.completedLessonIds.filter((x): x is string => typeof x === 'string' && x.length > 0),
        ),
      )
    : []
  const lastOpenedLessonId =
    typeof rec.lastOpenedLessonId === 'string' && rec.lastOpenedLessonId.length > 0
      ? rec.lastOpenedLessonId
      : null
  const lastOpenedAt =
    typeof rec.lastOpenedAt === 'number' && Number.isFinite(rec.lastOpenedAt)
      ? rec.lastOpenedAt
      : null
  const finishedAt =
    typeof rec.finishedAt === 'number' && Number.isFinite(rec.finishedAt) ? rec.finishedAt : null

  let lastPlayedAt: number | null
  if (rec.lastPlayedAt === null) {
    lastPlayedAt = null
  } else if (typeof rec.lastPlayedAt === 'number' && Number.isFinite(rec.lastPlayedAt)) {
    lastPlayedAt = rec.lastPlayedAt
  } else if (lastOpenedLessonId !== null || completedLessonIds.length > 0) {
    // An account's copy may hold an entry with no lastPlayedAt.
    lastPlayedAt = lastOpenedAt ?? finishedAt ?? null
  } else {
    lastPlayedAt = null
  }

  return {
    completedLessonIds,
    lastOpenedLessonId,
    lastOpenedAt,
    lastPlayedAt,
    finishedAt,
  }
}

function parseProgressMap(value: unknown): Record<string, SiteCourseProgress> {
  const out: Record<string, SiteCourseProgress> = Object.create(null)
  for (const [courseId, val] of Object.entries(fieldsOf(value) ?? {})) {
    const entry = courseId ? parseProgressEntry(val) : null
    if (entry) out[courseId] = entry
  }
  return out
}

function parseActivity(value: unknown): LessonFinishRecord[] {
  return Array.isArray(value) ? deduplicateActivity(value) : []
}

function parseFirstLessonDay(value: unknown): string | null {
  return typeof value === 'string' && DAY_KEY_RE.test(value) ? value : null
}

function parseClearedCourses(value: unknown): Record<string, number> {
  const out: Record<string, number> = Object.create(null)
  for (const [courseId, ts] of Object.entries(fieldsOf(value) ?? {})) {
    if (courseId && typeof ts === 'number' && Number.isFinite(ts) && ts > 0) out[courseId] = Math.floor(ts)
  }
  return out
}

function parseState(from: Fields): UnifiedCourseState {
  const clearedCourses = parseClearedCourses(from.clearedCourses)
  return {
    version: 1,
    progress: parseProgressMap(from.progress),
    activity: parseActivity(from.activity),
    lessonDrafts: plainMap(fieldsOf(from.lessonDrafts) ?? {}),
    firstLessonDay: parseFirstLessonDay(from.firstLessonDay),
    ...(Object.keys(clearedCourses).length > 0 ? { clearedCourses } : {}),
  }
}

/** The later of two times. One from a clock that was set wrong loses to any believable one, or it would win for ever. */
function laterTime(a: number | null, b: number | null): number | null {
  if (a === null || b === null) return a ?? b
  const limit = Date.now() + CLOCK_ROOM_MS
  if (a > limit !== b > limit) return a > limit ? b : a
  return Math.max(a, b)
}

function mergeProgressEntries(
  base: SiteCourseProgress | undefined,
  incoming: SiteCourseProgress,
): SiteCourseProgress {
  if (!base) return { ...incoming, completedLessonIds: [...incoming.completedLessonIds] }
  const completedLessonIds = Array.from(
    new Set([...base.completedLessonIds, ...incoming.completedLessonIds]),
  )
  const lastOpenedAt = laterTime(base.lastOpenedAt, incoming.lastOpenedAt)
  const lastOpenedLessonId =
    (lastOpenedAt === base.lastOpenedAt ? base : incoming).lastOpenedLessonId ?? null
  const lastPlayedAt = laterTime(base.lastPlayedAt ?? null, incoming.lastPlayedAt ?? null)
  const finishedAt =
    base.finishedAt !== null && incoming.finishedAt !== null
      ? Math.min(base.finishedAt, incoming.finishedAt)
      : (base.finishedAt ?? incoming.finishedAt)

  return {
    completedLessonIds,
    lastOpenedLessonId,
    lastOpenedAt,
    lastPlayedAt,
    finishedAt,
  }
}

/** The last read, good for as long as the saved text is the same. Never changed in place: writers start from a copy. */
let lastRead: { raw: string | null; state: UnifiedCourseState } | null = null
let saidUnreadable = false

function unreadable(): null {
  if (!saidUnreadable) {
    logWarn('courses', 'courses.progress_unreadable', 'Your progress could not be read. Reopen Syntax and try again.')
  }
  saidUnreadable = true
  return null
}

/** The saved state, or null when this browser will not let it be read. Text that is not ours is set aside. */
function readState(): UnifiedCourseState | null {
  let raw: string | null
  try {
    raw = localStorage.getItem(COURSE_STATE_STORAGE_KEY)
  } catch {
    return unreadable()
  }
  if (lastRead?.raw === raw) return lastRead.state

  let saved: Fields | null = null
  try {
    saved = raw === null ? {} : fieldsOf(JSON.parse(raw))
  } catch {
    // Not JSON: handled with a value of the wrong shape.
  }
  if (raw !== null && saved?.version !== 1) {
    if (!setAside(COURSE_STATE_STORAGE_KEY)) return unreadable()
    raw = null
    saved = {}
  }

  saidUnreadable = false
  lastRead = { raw, state: parseState(saved ?? {}) }
  return lastRead.state
}

export function tellCoursesChanged(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(SITE_COURSES_EVENT))
}

function saveState(state: UnifiedCourseState): void {
  const raw = JSON.stringify(state)
  localStorage.setItem(COURSE_STATE_STORAGE_KEY, raw)
  lastRead = { raw, state }
}

/**
 * The one way the state changes: `edit` works on a copy, and answers whether it changed anything ('quietly' when no
 * screen shows it). False when nothing was saved; what was saved before is then still there.
 */
function change(edit: (state: UnifiedCourseState) => boolean | 'quietly'): boolean {
  const saved = readState()
  if (!saved) return false
  const state = { ...saved, progress: plainMap(saved.progress), lessonDrafts: plainMap(saved.lessonDrafts) }
  const changed = edit(state)
  if (!changed) return false
  try {
    saveState(state)
  } catch {
    logWarn(
      'courses',
      'courses.progress_write_failed',
      'Could not save course progress. Check the space on this device and try again.',
    )
    return false
  }
  if (changed !== 'quietly') tellCoursesChanged()
  return true
}

/** The saved state, or an empty one when it cannot be read. Shared between callers: never change it in place. */
export function readUnifiedCourseState(): UnifiedCourseState {
  return readState() ?? emptyState()
}

export function readAllCourseProgress(): Record<string, SiteCourseProgress> {
  return readUnifiedCourseState().progress
}

export function readCourseProgress(courseId: string): SiteCourseProgress {
  const map = readAllCourseProgress()
  return map[courseId] ?? emptyProgress()
}

/** Now, or just after `last` when this device's clock is behind the one that wrote it. */
function nowAfter(last: number | null): number {
  const now = Date.now()
  return last !== null && last >= now && last <= now + CLOCK_ROOM_MS ? last + 1 : now
}

function recordOpened(courseId: string, lessonId: string | null, at?: number): boolean {
  const course = courseId.trim()
  if (!course) return false
  return change(state => {
    const prev = state.progress[course] ?? emptyProgress()
    const when = at ?? nowAfter(prev.lastOpenedAt)
    state.progress[course] = {
      ...prev,
      lastOpenedAt: when,
      ...(lessonId ? { lastOpenedLessonId: lessonId, lastPlayedAt: when } : {}),
    }
    state.firstLessonDay ??= toLocalDayKey(new Date(when))
    return true
  })
}

/** Records that a learner opened a lesson: the course was both opened and played. */
export function recordLessonPlayed(courseId: string, lessonId: string, at?: number): boolean {
  const lesson = lessonId.trim()
  return lesson !== '' && recordOpened(courseId, lesson, at)
}

/** Records that a learner looked at a course without starting a lesson. When it was last played stays as it was. */
export function recordCourseViewed(courseId: string, at?: number): boolean {
  return recordOpened(courseId, null, at)
}

/** Records that a learner opened a course, and the lesson when they went into one. */
export function recordCourseProgressOpened(courseId: string, lessonId?: string): void {
  if (lessonId?.trim()) recordLessonPlayed(courseId, lessonId)
  else recordCourseViewed(courseId)
}

/** Adds to the diary. False when that lesson is already in it for that day. */
function addFinish(state: UnifiedCourseState, courseId: string, lessonId: string, localDay?: string): boolean {
  const record: LessonFinishRecord = { courseId, lessonId, localDay: parseFirstLessonDay(localDay) ?? toLocalDayKey() }
  const key = lessonActivityRecordKey(record)
  if (state.activity.some(rec => lessonActivityRecordKey(rec) === key)) return false
  state.activity = [...state.activity, record]
  return true
}

/** Marks a lesson finished in both course progress and the activity diary in one write. */
export function markCourseLessonFinished(
  courseId: string,
  lessonId: string,
  totalLessons: number,
  localDay?: string,
): boolean {
  const course = courseId.trim()
  const lesson = lessonId.trim()
  if (!course || !lesson) return false
  return change(state => {
    const prev = state.progress[course] ?? emptyProgress()
    const completedLessonIds = Array.from(new Set([...prev.completedLessonIds, lesson]))
    const at = nowAfter(prev.lastOpenedAt)
    const isFinished = totalLessons > 0 && completedLessonIds.length >= totalLessons
    state.progress[course] = {
      completedLessonIds,
      lastOpenedLessonId: lesson,
      lastOpenedAt: at,
      lastPlayedAt: at,
      finishedAt: isFinished ? (prev.finishedAt ?? at) : prev.finishedAt,
    }
    addFinish(state, course, lesson, localDay)
    return true
  })
}

/** Every saved place in a course's lessons, by lesson id. Null when this browser will not let them be read. */
export function readCourseLessonDraftsFromState(courseId: string): Record<string, unknown> | null {
  const state = readState()
  if (!state) return null
  const drafts: Record<string, unknown> = Object.create(null)
  const prefix = courseId + '/'
  for (const [key, val] of Object.entries(state.lessonDrafts)) {
    if (key.startsWith(prefix)) drafts[key.slice(prefix.length)] = structuredClone(val)
  }
  return drafts
}

/** The saved place in one lesson, or undefined when there is none. */
export function readLessonDraftFromState(courseId: string, lessonId: string): unknown {
  return readUnifiedCourseState().lessonDrafts[`${courseId}/${lessonId}`]
}

/** Saves the place in one lesson. */
export function writeLessonDraftInState(courseId: string, lessonId: string, save: unknown): boolean {
  return change(state => {
    state.lessonDrafts[`${courseId}/${lessonId}`] = save
    return 'quietly'
  })
}

export function deleteCourseProgress(courseId: string): boolean {
  return change(state => {
    const prev = state.progress[courseId]
    const prevActivity = Math.max(prev?.lastOpenedAt ?? 0, prev?.lastPlayedAt ?? 0, prev?.finishedAt ?? 0)
    const when = Math.max(nowAfter(prev?.lastOpenedAt ?? null), prevActivity + 1)
    delete state.progress[courseId]
    const prefix = courseId + '/'
    for (const key of Object.keys(state.lessonDrafts)) {
      if (key.startsWith(prefix)) delete state.lessonDrafts[key]
    }
    const cleared = plainMap(state.clearedCourses ?? {})
    cleared[courseId] = Math.max(cleared[courseId] ?? 0, when)
    state.clearedCourses = cleared
    return true
  })
}

function latestProgressTime(entry: SiteCourseProgress | undefined): number {
  if (!entry) return 0
  return Math.max(entry.lastOpenedAt ?? 0, entry.lastPlayedAt ?? 0, entry.finishedAt ?? 0)
}

interface OtherState {
  progress?: Record<string, unknown>
  activity?: readonly LessonFinishRecord[]
  firstLessonDay?: string | null
}

function mergeInto(state: UnifiedCourseState, account: OtherState): boolean {
  let changed = false
  const rawProgress = fieldsOf(account.progress) ?? {}
  const cleared = plainMap(state.clearedCourses ?? {})
  let clearedChanged = false
  for (const [courseId, incoming] of Object.entries(parseProgressMap(account.progress))) {
    const rawEntry = fieldsOf(rawProgress[courseId])
    const incCleared =
      typeof rawEntry?.clearedAt === 'number' && Number.isFinite(rawEntry.clearedAt) && rawEntry.clearedAt > 0
        ? Math.floor(rawEntry.clearedAt)
        : null
    const localCleared = cleared[courseId] ?? null
    const prev = state.progress[courseId]
    const prevAt = latestProgressTime(prev)
    const incAt = latestProgressTime(incoming)

    if (incCleared !== null && incCleared > (localCleared ?? 0)) {
      cleared[courseId] = incCleared
      clearedChanged = true
      if (incCleared >= prevAt && prev) {
        delete state.progress[courseId]
        changed = true
      }
    }
    const effectiveCleared = cleared[courseId] ?? null
    if (effectiveCleared !== null && effectiveCleared >= incAt) continue

    const next = mergeProgressEntries(prev, incoming)
    if (prev && sameProgress(prev, next)) continue
    state.progress[courseId] = next
    changed = true
  }
  if (clearedChanged) state.clearedCourses = cleared
  const diary = deduplicateActivity([...state.activity, ...(account.activity ?? [])])
  if (diary.length > state.activity.length) {
    state.activity = diary
    changed = true
  }
  const day = parseFirstLessonDay(account.firstLessonDay)
  if (day !== null && (state.firstLessonDay === null || day < state.firstLessonDay)) {
    state.firstLessonDay = day
    changed = true
  }
  return changed
}

/**
 * The saved text `here` with everything another browser copy of it holds, `there`, added. Writes nothing. Where both hold
 * a place in the same lesson, it is the place of whoever played that course last.
 */
export function mergedStateText(here: string, there: string): string {
  const state = parseState(fieldsOf(JSON.parse(here)) ?? {})
  const other = parseState(fieldsOf(JSON.parse(there)) ?? {})
  const played = (from: UnifiedCourseState, course: string) => latestProgressTime(from.progress[course])
  for (const [key, save] of Object.entries(other.lessonDrafts)) {
    const course = key.slice(0, key.indexOf('/'))
    if ((state.clearedCourses?.[course] ?? 0) > played(other, course)) continue
    if (!(key in state.lessonDrafts) || played(other, course) > played(state, course)) state.lessonDrafts[key] = save
  }
  const cleared = Object.entries(other.clearedCourses ?? {}).map(([course, clearedAt]) => [course, { ...(other.progress[course] ?? emptyProgress()), clearedAt }])
  mergeInto(state, { ...other, progress: { ...other.progress, ...Object.fromEntries(cleared) } })
  return JSON.stringify(state)
}

/** What the account knows, joined with what is here. Nothing finished on either side is ever dropped unless reset more recently. */
export function mergeAccountState(account: OtherState): boolean {
  return change(state => mergeInto(state, account))
}

/** Whether two entries say the same. Lessons are only ever added, so the count is enough for entries that were merged. */
function sameProgress(a: SiteCourseProgress, b: SiteCourseProgress): boolean {
  return (
    a.completedLessonIds.length === b.completedLessonIds.length &&
    a.lastOpenedAt === b.lastOpenedAt &&
    a.lastOpenedLessonId === b.lastOpenedLessonId &&
    (a.lastPlayedAt ?? null) === (b.lastPlayedAt ?? null) &&
    a.finishedAt === b.finishedAt
  )
}

/** The day of the first lesson ever opened. */
export const readFirstLessonDay = (): string | null => readUnifiedCourseState().firstLessonDay

/** Removes everything a learner did from this device. */
export function clearUnifiedCourseState(): void {
  writeText(COURSE_STATE_STORAGE_KEY, null)
  lastRead = null
  saidUnreadable = false
  tellCoursesChanged()
}
