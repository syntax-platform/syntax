// The one saved record of what a learner did: progress, when each course was last played, the diary of finishes, and
// the place inside each lesson. It lives in `syntax.course.state.v1` and nowhere else.
// Four older keys are still read, forever, and removed once what they held is saved here. The builds on Beta and
// Stable already read this key first, so going back to one of them loses nothing (olderShapes.test.ts).
import { logWarn } from '../core/log'
import { setAside } from '../core/storage/setAside'
import { syntaxCourse } from './realCourses'
import type { CourseOrigin, SiteCourse, SiteCourseProgress, SiteExtensionRecord } from './types'

export const COURSE_STATE_STORAGE_KEY = 'syntax.course.state.v1'
export const LEGACY_PROGRESS_STORAGE_KEY = 'syntax.site.progress.v1'
export const LEGACY_ACTIVITY_STORAGE_KEY = 'syntax.lesson-activity.v1'
export const LEGACY_RECENCY_STORAGE_KEY = 'syntax.home.recency.v1'
export const LEGACY_LESSON_DRAFTS_KEY = 'syntax.lesson.loop.v1'

export const SITE_COURSES_CHANGED_EVENT = 'syntax:site-courses-changed'
export const LESSON_ACTIVITY_CHANGED_EVENT = 'syntax:lesson-activity-changed'
export const HOME_RECENCY_CHANGED_EVENT = 'syntax:home-recency-changed'

export interface LessonFinishRecord {
  courseId: string
  lessonId: string
  /** Device local calendar date in YYYY-MM-DD format at the time of finish. */
  localDay: string
}

export interface RecentFinishTransition {
  courseId: string
  lessonId: string
  prevLessonTitle: string
  prevCompletedCount: number
  at: number
}

export interface HomeRecencyState {
  firstLessonDay: string | null
  lastFinished: RecentFinishTransition | null
}

export interface UnifiedCourseState {
  version: 1
  progress: Record<string, SiteCourseProgress>
  activity: LessonFinishRecord[]
  lessonDrafts: Record<string, unknown>
  firstLessonDay: string | null
  lastFinished: RecentFinishTransition | null
  clearedCourses?: Record<string, number>
}

const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/
const FRESH_AI_COURSE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

/** A day of room for clocks and time zones. A time further ahead than this came from a device whose clock is wrong. */
const CLOCK_ROOM_MS = 24 * 60 * 60 * 1000

const OLD_KEYS = [
  LEGACY_PROGRESS_STORAGE_KEY,
  LEGACY_LESSON_DRAFTS_KEY,
  LEGACY_RECENCY_STORAGE_KEY,
  LEGACY_ACTIVITY_STORAGE_KEY,
] as const
const ALL_KEYS = [COURSE_STATE_STORAGE_KEY, ...OLD_KEYS] as const

export function toLocalDayKey(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseLocalDayKey(
  dayKey: string,
): { year: number; month: number; day: number; utcMs: number } | null {
  if (!DAY_KEY_RE.test(dayKey)) return null
  const year = Number.parseInt(dayKey.slice(0, 4), 10)
  const month = Number.parseInt(dayKey.slice(5, 7), 10)
  const day = Number.parseInt(dayKey.slice(8, 10), 10)
  const utcMs = Date.UTC(year, month - 1, day)
  const check = new Date(utcMs)
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null
  }
  return { year, month, day, utcMs }
}

export function formatUtcDayKey(utcMs: number): string {
  const d = new Date(utcMs)
  const year = d.getUTCFullYear()
  const month = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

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
    lastFinished: null,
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

export function isValidActivityRecord(value: unknown): value is LessonFinishRecord {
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
    // Migrate older saves that recorded lesson play through lastOpenedAt or finishedAt.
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

function parseLastFinished(value: unknown): RecentFinishTransition | null {
  const lf = fieldsOf(value)
  return lf &&
    typeof lf.courseId === 'string' &&
    typeof lf.lessonId === 'string' &&
    typeof lf.prevLessonTitle === 'string' &&
    typeof lf.prevCompletedCount === 'number' &&
    typeof lf.at === 'number'
    ? {
        courseId: lf.courseId,
        lessonId: lf.lessonId,
        prevLessonTitle: lf.prevLessonTitle,
        prevCompletedCount: lf.prevCompletedCount,
        at: lf.at,
      }
    : null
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
    lastFinished: parseLastFinished(from.lastFinished),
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

/** Folds what the four older keys hold into the state. */
function mergeOlder(state: UnifiedCourseState, older: Record<(typeof OLD_KEYS)[number], Fields | null>): void {
  const mergeEntry = (courseId: string, entry: SiteCourseProgress) => {
    state.progress[courseId] = mergeProgressEntries(state.progress[courseId], entry)
  }
  for (const [courseId, entry] of Object.entries(parseProgressMap(older[LEGACY_PROGRESS_STORAGE_KEY]))) {
    mergeEntry(courseId, entry)
  }
  // An older key is only there when an older build wrote it after this one last saved, so its place is the newer one.
  Object.assign(state.lessonDrafts, older[LEGACY_LESSON_DRAFTS_KEY])

  const recency = older[LEGACY_RECENCY_STORAGE_KEY]
  const firstDay = parseFirstLessonDay(recency?.firstLessonDay)
  if (firstDay && (!state.firstLessonDay || firstDay < state.firstLessonDay)) state.firstLessonDay = firstDay
  state.lastFinished ??= parseLastFinished(recency?.lastFinished)
  for (const [courseId, item] of Object.entries(fieldsOf(recency?.lastOpenedByCourse) ?? {})) {
    const opened = fieldsOf(item)
    if (!courseId || typeof opened?.at !== 'number' || !Number.isFinite(opened.at)) continue
    const lessonId = typeof opened.lessonId === 'string' && opened.lessonId ? opened.lessonId : null
    mergeEntry(courseId, {
      completedLessonIds: [],
      lastOpenedLessonId: lessonId,
      lastOpenedAt: opened.at,
      lastPlayedAt: lessonId ? opened.at : null,
      finishedAt: null,
    })
  }
  const diary = parseActivity(older[LEGACY_ACTIVITY_STORAGE_KEY]?.records)
  if (diary.length > 0) state.activity = deduplicateActivity([...state.activity, ...diary])
}

/** The last read, good for as long as the saved text is the same. Never changed in place: writers start from a copy. */
let lastRead: { raws: readonly (string | null)[]; state: UnifiedCourseState } | null = null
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
  let raws: (string | null)[]
  try {
    raws = ALL_KEYS.map(key => localStorage.getItem(key))
  } catch {
    return unreadable()
  }
  if (lastRead && raws.every((raw, i) => raw === lastRead!.raws[i])) return lastRead.state

  const saved = {} as Record<(typeof ALL_KEYS)[number], Fields | null>
  for (const [i, key] of ALL_KEYS.entries()) {
    const raw = raws[i]!
    saved[key] = null
    if (raw === null) continue
    try {
      saved[key] = fieldsOf(JSON.parse(raw))
    } catch {
      // Not JSON: handled with a value of the wrong shape.
    }
    if (saved[key] && (key !== COURSE_STATE_STORAGE_KEY || saved[key].version === 1)) continue
    saved[key] = null
    if (!setAside(key)) return unreadable()
    raws[i] = null
  }

  const state = parseState(saved[COURSE_STATE_STORAGE_KEY] ?? {})
  mergeOlder(state, saved)
  saidUnreadable = false
  lastRead = { raws, state }
  return state
}

interface Changes {
  courses?: boolean
  activity?: boolean
  recency?: boolean
}

function emitEvents(events: Changes): void {
  if (typeof window === 'undefined') return
  if (events.courses) window.dispatchEvent(new CustomEvent(SITE_COURSES_CHANGED_EVENT))
  if (events.activity) window.dispatchEvent(new CustomEvent(LESSON_ACTIVITY_CHANGED_EVENT))
  if (events.recency) window.dispatchEvent(new CustomEvent(HOME_RECENCY_CHANGED_EVENT))
}

function saveState(state: UnifiedCourseState): void {
  const raw = JSON.stringify(state)
  try {
    localStorage.setItem(COURSE_STATE_STORAGE_KEY, raw)
  } catch (error) {
    // No room. The older copies are already part of `state`, so their space can hold it.
    const older = OLD_KEYS.map(key => [key, localStorage.getItem(key)] as const).filter(([, value]) => value !== null)
    if (older.length === 0) throw error
    for (const [key] of older) localStorage.removeItem(key)
    try {
      localStorage.setItem(COURSE_STATE_STORAGE_KEY, raw)
    } catch (stillFull) {
      for (const [key, value] of older) localStorage.setItem(key, value!)
      throw stillFull
    }
  }
  for (const key of OLD_KEYS) localStorage.removeItem(key)
  lastRead = { raws: [raw, ...OLD_KEYS.map(() => null)], state }
}

/**
 * The one way the state changes: `edit` works on a copy, and answers what changed for the open screens, or null for
 * nothing. False when nothing was saved; what was saved before is then still there.
 */
function change(edit: (state: UnifiedCourseState) => Changes | null): boolean {
  const saved = readState()
  if (!saved) return false
  const state = { ...saved, progress: plainMap(saved.progress), lessonDrafts: plainMap(saved.lessonDrafts) }
  const changes = edit(state)
  if (!changes) return false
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
  emitEvents(changes)
  return true
}

/** The saved state, or an empty one when it cannot be read. Shared between callers: never change it in place. */
export function readUnifiedCourseState(): UnifiedCourseState {
  return readState() ?? emptyState()
}

/** The saved state, for a screen that has its own way of saying it could not be read. */
export function readUnifiedCourseStateOrThrow(): UnifiedCourseState {
  const state = readState()
  if (!state) throw new Error('Your progress could not be read.')
  return state
}

export function readAllUnifiedProgress(): Record<string, SiteCourseProgress> {
  return readUnifiedCourseState().progress
}

export function readUnifiedCourseProgress(courseId: string): SiteCourseProgress {
  const map = readAllUnifiedProgress()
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
    const recency = state.firstLessonDay === null
    state.firstLessonDay ??= toLocalDayKey(new Date(when))
    return { courses: true, recency }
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

/** Adds to the diary. False when that lesson is already in it for that day. */
function addFinish(state: UnifiedCourseState, courseId: string, lessonId: string, localDay?: string): boolean {
  const record: LessonFinishRecord = { courseId, lessonId, localDay: parseFirstLessonDay(localDay) ?? toLocalDayKey() }
  const key = lessonActivityRecordKey(record)
  if (state.activity.some(rec => lessonActivityRecordKey(rec) === key)) return false
  state.activity = [...state.activity, record]
  return true
}

/** Marks a lesson finished in both course progress and the activity diary in one write. */
export function recordLessonFinishedInState(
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
    return { courses: true, activity: addFinish(state, course, lesson, localDay) }
  })
}

export function recordActivityFinishOnly(input: {
  courseId: string
  lessonId: string
  localDay?: string
}): boolean {
  const courseId = input.courseId.trim()
  const lessonId = input.lessonId.trim()
  if (!courseId || !lessonId) return false
  return change(state => (addFinish(state, courseId, lessonId, input.localDay) ? { activity: true } : null))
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
    return {}
  })
}

export function deleteCourseProgressFromState(courseId: string): boolean {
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
    return { courses: true }
  })
}

export function deleteCourseActivityFromState(courseId: string): boolean {
  return change(state => {
    const kept = state.activity.filter(rec => rec.courseId !== courseId)
    if (kept.length === state.activity.length) return null
    state.activity = kept
    return { activity: true }
  })
}

function latestProgressTime(entry: SiteCourseProgress | undefined): number {
  if (!entry) return 0
  return Math.max(entry.lastOpenedAt ?? 0, entry.lastPlayedAt ?? 0, entry.finishedAt ?? 0)
}

/** What the account knows, joined with what is here. Nothing finished on either side is ever dropped unless reset more recently. */
export function mergeAccountState(account: {
  progress?: Record<string, unknown>
  activity?: readonly LessonFinishRecord[]
  firstLessonDay?: string | null
}): boolean {
  return change(state => {
    let courses = false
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
          courses = true
        }
      }
      const effectiveCleared = cleared[courseId] ?? null
      if (effectiveCleared !== null && effectiveCleared >= incAt) continue

      const next = mergeProgressEntries(prev, incoming)
      if (prev && sameProgress(prev, next)) continue
      state.progress[courseId] = next
      courses = true
    }
    if (clearedChanged) state.clearedCourses = cleared
    const diary = deduplicateActivity([...state.activity, ...(account.activity ?? [])])
    const activity = diary.length > state.activity.length
    if (activity) state.activity = diary
    const day = parseFirstLessonDay(account.firstLessonDay)
    const recency = day !== null && (state.firstLessonDay === null || day < state.firstLessonDay)
    if (recency) state.firstLessonDay = day
    return courses || activity || recency ? { courses, activity, recency } : null
  })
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

export function readUnifiedHomeRecency(): HomeRecencyState {
  const { firstLessonDay, lastFinished } = readUnifiedCourseState()
  return { firstLessonDay, lastFinished }
}

export function recordRecentFinishTransitionInState(info: RecentFinishTransition): void {
  change(state => {
    state.firstLessonDay ??= toLocalDayKey()
    state.lastFinished = info
    return { recency: true }
  })
}

export function consumeRecentFinishTransitionInState(courseId: string): RecentFinishTransition | null {
  const matched = readUnifiedCourseState().lastFinished
  if (matched?.courseId !== courseId) return null
  change(state => {
    state.lastFinished = null
    return { recency: true }
  })
  return Date.now() - matched.at < 10 * 60 * 1000 ? matched : null
}

/** Removes everything a learner did from this device. */
export function clearUnifiedCourseState(): void {
  try {
    for (const key of ALL_KEYS) localStorage.removeItem(key)
  } catch {
    // Site data is blocked: there is nothing saved to remove.
  }
  lastRead = null
  saidUnreadable = false
  emitEvents({ courses: true, activity: true, recency: true })
}

/**
 * Canonical source of truth for finished lessons across Home, Profile, and Library.
 * Reconciles each enabled course's `completedLessonIds` with its earliest recorded finish day.
 */
export function finishedLessonRecords(input: {
  courses: readonly SiteCourse[]
  records: readonly LessonFinishRecord[]
  todayKey?: string
}): LessonFinishRecord[] {
  const todayKey = input.todayKey ?? toLocalDayKey()
  const finishedByCourse = new Map<string, Set<string>>()
  for (const course of input.courses) {
    if (course.enabled === false) continue
    const lessonIds = new Set(course.lessons.map(lesson => lesson.id))
    const finished = new Set<string>()
    for (const id of course.progress.completedLessonIds) {
      if (lessonIds.has(id)) finished.add(id)
    }
    finishedByCourse.set(course.id, finished)
  }

  const firstDay = new Map<string, LessonFinishRecord>()
  for (const record of input.records) {
    if (!parseLocalDayKey(record.localDay) || record.localDay > todayKey) continue
    if (!finishedByCourse.get(record.courseId)?.has(record.lessonId)) continue
    const key = `${record.courseId}::${record.lessonId}`
    const seen = firstDay.get(key)
    if (!seen || record.localDay < seen.localDay) {
      firstDay.set(key, {
        courseId: record.courseId,
        lessonId: record.lessonId,
        localDay: record.localDay,
      })
    }
  }

  const out: LessonFinishRecord[] = []
  for (const course of input.courses) {
    const finished = finishedByCourse.get(course.id)
    if (!finished) continue
    const fallbackDay = courseFallbackDay(course, todayKey)
    for (const lesson of course.lessons) {
      if (!finished.has(lesson.id)) continue
      out.push(
        firstDay.get(`${course.id}::${lesson.id}`) ?? {
          courseId: course.id,
          lessonId: lesson.id,
          localDay: fallbackDay,
        },
      )
    }
  }
  return out.sort((a, b) => a.localDay.localeCompare(b.localDay))
}

function courseFallbackDay(course: SiteCourse, todayKey: string): string {
  const at =
    course.progress.finishedAt ??
    course.progress.lastPlayedAt ??
    course.progress.lastOpenedAt
  if (at === null || at === undefined || !Number.isFinite(at) || at <= 0) return todayKey
  const day = toLocalDayKey(new Date(at))
  return day > todayKey ? todayKey : day
}

/** Finished lessons of one course: only ids that are lessons of the course, each once. */
export function finishedLessonCount(course: Pick<SiteCourse, 'lessons' | 'progress'>): number {
  const done = new Set(course.progress.completedLessonIds)
  let count = 0
  for (const lesson of course.lessons) if (done.has(lesson.id)) count += 1
  return count
}

/** Derives a course's origin from its extension record so Library and Home can prioritize cleanly. */
export function deriveCourseOrigin(
  record: Pick<SiteExtensionRecord, 'id' | 'origin' | 'isSample' | 'source' | 'serverId'>,
): CourseOrigin {
  if (record.origin) return record.origin
  if (record.isSample || record.source === 'sample' || syntaxCourse(record.id)) return 'builtin'
  if (record.source === 'link') return 'community'
  if (record.serverId) return 'madeWithAi'
  return 'imported'
}

/** Exact timestamp when the learner last played a lesson in this course, or null if never played. */
export function getCourseLastPlayedAt(course: Pick<SiteCourse, 'progress'>): number | null {
  if (course.progress.lastPlayedAt !== undefined) {
    return course.progress.lastPlayedAt
  }
  if (
    course.progress.lastOpenedLessonId !== null ||
    course.progress.completedLessonIds.length > 0
  ) {
    return course.progress.lastOpenedAt ?? course.progress.finishedAt ?? null
  }
  return null
}

/** Exact creation timestamp of a course, falling back to addedAt when createdAt is absent. */
export function getCourseCreatedAt(course: Pick<SiteCourse, 'createdAt' | 'addedAt'>): number {
  return course.createdAt ?? course.addedAt
}

/** Origin of a course (`madeWithAi`, `community`, `builtin`, or `imported`). */
export function getCourseOrigin(course: Pick<SiteCourse, 'origin' | 'isSample'>): CourseOrigin {
  if (course.origin) return course.origin
  return course.isSample ? 'builtin' : 'imported'
}

/**
 * Sorts Library courses so a newly created AI course surfaces first, followed by recently played
 * courses, then recently added courses.
 */
export function selectLibraryCoursesByPriority(
  courses: readonly SiteCourse[],
  now: number = Date.now(),
): SiteCourse[] {
  return [...courses].sort((a, b) => {
    const aOrigin = getCourseOrigin(a)
    const bOrigin = getCourseOrigin(b)
    const aPlayed = getCourseLastPlayedAt(a)
    const bPlayed = getCourseLastPlayedAt(b)
    const aFreshAi =
      aOrigin === 'madeWithAi' &&
      aPlayed === null &&
      now - getCourseCreatedAt(a) < FRESH_AI_COURSE_WINDOW_MS
    const bFreshAi =
      bOrigin === 'madeWithAi' &&
      bPlayed === null &&
      now - getCourseCreatedAt(b) < FRESH_AI_COURSE_WINDOW_MS
    if (aFreshAi !== bFreshAi) return aFreshAi ? -1 : 1
    if (aFreshAi && bFreshAi) {
      const diff = getCourseCreatedAt(b) - getCourseCreatedAt(a)
      if (diff !== 0) return diff
    }
    if ((aPlayed ?? 0) !== (bPlayed ?? 0)) {
      return (bPlayed ?? 0) - (aPlayed ?? 0)
    }
    if (b.addedAt !== a.addedAt) return b.addedAt - a.addedAt
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  })
}

/** Picks the best course to resume on Home, preferring most recently played in-progress courses. */
export function selectHomeResumeCourse(courses: readonly SiteCourse[]): SiteCourse | null {
  const candidates = courses.filter(course => course.enabled !== false && course.lessons.length > 0)
  if (candidates.length === 0) return null

  const inProgress = candidates.filter(course => {
    const done = new Set(course.progress.completedLessonIds)
    const finishedCount = course.lessons.filter(lesson => done.has(lesson.id)).length
    return finishedCount < course.lessons.length && (getCourseLastPlayedAt(course) !== null || finishedCount > 0)
  })
  if (inProgress.length > 0) {
    return [...inProgress].sort(
      (a, b) =>
        (getCourseLastPlayedAt(b) ?? 0) - (getCourseLastPlayedAt(a) ?? 0) ||
        b.addedAt - a.addedAt,
    )[0]!
  }

  return selectLibraryCoursesByPriority(candidates)[0] ?? null
}
