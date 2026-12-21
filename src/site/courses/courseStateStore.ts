// One authoritative client store for course progress, lesson-play recency, lesson drafts,
// finish activity, and finished-lesson reconciliation.
// Migrates losslessly from syntax.site.progress.v1, syntax.home.recency.v1 (including legacy
// lastOpenedByCourse), syntax.lesson-activity.v1, and syntax.lesson.loop.v1, and mirrors writes
// back so older readers and existing tests continue to work without losing progress.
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
}

const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/
const FRESH_AI_COURSE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

let lastMirroredRaw: {
  progress: string | null
  activity: string | null
  recency: string | null
  drafts: string | null
} | null = null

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

function parseLessonDraftsMap(raw: string | null): { map: Record<string, unknown>; corrupted: boolean } {
  const out: Record<string, unknown> = Object.create(null)
  if (raw === null) return { map: out, corrupted: false }
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { map: out, corrupted: true }
    }
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (key) out[key] = value
    }
    return { map: out, corrupted: false }
  } catch {
    return { map: out, corrupted: true }
  }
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

function deduplicateActivity(records: readonly LessonFinishRecord[]): LessonFinishRecord[] {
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

function parseProgressMap(raw: string | null): { map: Record<string, SiteCourseProgress>; corrupted: boolean } {
  const out: Record<string, SiteCourseProgress> = Object.create(null)
  if (raw === null) return { map: out, corrupted: false }
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { map: out, corrupted: true }
    }
    for (const [courseId, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!courseId) continue
      const entry = parseProgressEntry(val)
      if (entry) out[courseId] = entry
    }
    return { map: out, corrupted: false }
  } catch {
    return { map: out, corrupted: true }
  }
}

function parseLegacyActivity(raw: string | null): LessonFinishRecord[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as { records?: unknown } | null
    return Array.isArray(parsed?.records)
      ? deduplicateActivity(parsed.records.filter(isValidActivityRecord))
      : []
  } catch {
    return []
  }
}

interface ParsedLegacyRecency {
  firstLessonDay: string | null
  lastFinished: RecentFinishTransition | null
  lastOpenedByCourse: Record<string, { at: number; lessonId: string | null }>
}

function parseLegacyRecency(raw: string | null): ParsedLegacyRecency {
  const fallback: ParsedLegacyRecency = {
    firstLessonDay: null,
    lastFinished: null,
    lastOpenedByCourse: Object.create(null),
  }
  if (!raw) return fallback
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown> | null
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback
    const firstLessonDay =
      typeof parsed.firstLessonDay === 'string' && DAY_KEY_RE.test(parsed.firstLessonDay)
        ? parsed.firstLessonDay
        : null
    const lf = parsed.lastFinished as Record<string, unknown> | null | undefined
    const lastFinished: RecentFinishTransition | null =
      lf &&
      typeof lf === 'object' &&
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

    const lastOpenedByCourse: Record<string, { at: number; lessonId: string | null }> = Object.create(null)
    const rawMap = parsed.lastOpenedByCourse
    if (rawMap && typeof rawMap === 'object' && !Array.isArray(rawMap)) {
      for (const [courseId, item] of Object.entries(rawMap as Record<string, unknown>)) {
        if (!courseId || !item || typeof item !== 'object' || Array.isArray(item)) continue
        const rec = item as Record<string, unknown>
        const at = typeof rec.at === 'number' && Number.isFinite(rec.at) ? rec.at : null
        if (at === null) continue
        const lessonId =
          typeof rec.lessonId === 'string' && rec.lessonId.length > 0 ? rec.lessonId : null
        lastOpenedByCourse[courseId] = { at, lessonId }
      }
    }
    return { firstLessonDay, lastFinished, lastOpenedByCourse }
  } catch {
    return fallback
  }
}

function parseUnifiedRaw(raw: string | null): { state: UnifiedCourseState | null; corrupted: boolean } {
  if (raw === null) return { state: null, corrupted: false }
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown> | null
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || parsed.version !== 1) {
      return { state: null, corrupted: true }
    }
    const progress: Record<string, SiteCourseProgress> = Object.create(null)
    if (parsed.progress && typeof parsed.progress === 'object' && !Array.isArray(parsed.progress)) {
      for (const [courseId, val] of Object.entries(parsed.progress as Record<string, unknown>)) {
        if (!courseId) continue
        const entry = parseProgressEntry(val)
        if (entry) progress[courseId] = entry
      }
    }
    const activity = Array.isArray(parsed.activity)
      ? deduplicateActivity(parsed.activity.filter(isValidActivityRecord))
      : []
    const firstLessonDay =
      typeof parsed.firstLessonDay === 'string' && DAY_KEY_RE.test(parsed.firstLessonDay)
        ? parsed.firstLessonDay
        : null
    const lf = parsed.lastFinished as Record<string, unknown> | null | undefined
    const lastFinished: RecentFinishTransition | null =
      lf &&
      typeof lf === 'object' &&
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
    const lessonDrafts: Record<string, unknown> = Object.create(null)
    if (
      parsed.lessonDrafts &&
      typeof parsed.lessonDrafts === 'object' &&
      !Array.isArray(parsed.lessonDrafts)
    ) {
      for (const [key, val] of Object.entries(parsed.lessonDrafts as Record<string, unknown>)) {
        if (key) lessonDrafts[key] = val
      }
    }
    return {
      state: { version: 1, progress, activity, lessonDrafts, firstLessonDay, lastFinished },
      corrupted: false,
    }
  } catch {
    return { state: null, corrupted: true }
  }
}

function mergeProgressEntries(
  base: SiteCourseProgress | undefined,
  incoming: SiteCourseProgress,
): SiteCourseProgress {
  if (!base) return { ...incoming, completedLessonIds: [...incoming.completedLessonIds] }
  const completedLessonIds = Array.from(
    new Set([...base.completedLessonIds, ...incoming.completedLessonIds]),
  )
  const useIncomingOpened =
    incoming.lastOpenedAt !== null &&
    (base.lastOpenedAt === null || incoming.lastOpenedAt > base.lastOpenedAt)
  const lastOpenedAt = useIncomingOpened ? incoming.lastOpenedAt : base.lastOpenedAt
  const lastOpenedLessonId =
    (useIncomingOpened ? incoming.lastOpenedLessonId : base.lastOpenedLessonId) ?? null
  const basePlayed = base.lastPlayedAt ?? null
  const incomingPlayed = incoming.lastPlayedAt ?? null
  const lastPlayedAt =
    basePlayed !== null && incomingPlayed !== null
      ? Math.max(basePlayed, incomingPlayed)
      : (basePlayed ?? incomingPlayed)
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

function safeGetItem(key: string): { ok: true; value: string | null } | { ok: false } {
  try {
    return { ok: true, value: localStorage.getItem(key) }
  } catch {
    return { ok: false }
  }
}

function readStateInternal(options?: {
  onCorruptedDrafts?: 'ignore' | 'set-aside' | 'fail'
}): { state: UnifiedCourseState; draftsCorrupted: boolean } | null {
  const unifiedRead = safeGetItem(COURSE_STATE_STORAGE_KEY)
  const progressRead = safeGetItem(LEGACY_PROGRESS_STORAGE_KEY)
  const activityRead = safeGetItem(LEGACY_ACTIVITY_STORAGE_KEY)
  const recencyRead = safeGetItem(LEGACY_RECENCY_STORAGE_KEY)
  const draftsRead = safeGetItem(LEGACY_LESSON_DRAFTS_KEY)

  if (!unifiedRead.ok || !progressRead.ok || !activityRead.ok || !recencyRead.ok || !draftsRead.ok) {
    logWarn('courses', 'courses.progress_unreadable', 'Your progress could not be read. Reopen Syntax and try again.')
    return null
  }

  const parsedUnified = parseUnifiedRaw(unifiedRead.value)
  if (parsedUnified.corrupted) {
    if (!setAside(COURSE_STATE_STORAGE_KEY)) {
      logWarn('courses', 'courses.progress_unreadable', 'Your progress could not be read. Reopen Syntax and try again.')
      return null
    }
  }

  const legacyChanged =
    !parsedUnified.state ||
    !lastMirroredRaw ||
    progressRead.value !== lastMirroredRaw.progress ||
    activityRead.value !== lastMirroredRaw.activity ||
    recencyRead.value !== lastMirroredRaw.recency ||
    draftsRead.value !== lastMirroredRaw.drafts

  if (parsedUnified.state && !legacyChanged) {
    return { state: parsedUnified.state, draftsCorrupted: false }
  }

  const state: UnifiedCourseState = parsedUnified.state
    ? {
        version: 1,
        progress: Object.assign(Object.create(null), parsedUnified.state.progress),
        activity: [...parsedUnified.state.activity],
        lessonDrafts: Object.assign(Object.create(null), parsedUnified.state.lessonDrafts),
        firstLessonDay: parsedUnified.state.firstLessonDay,
        lastFinished: parsedUnified.state.lastFinished,
      }
    : emptyState()

  const parsedProgress = parseProgressMap(progressRead.value)
  if (parsedProgress.corrupted) {
    if (!setAside(LEGACY_PROGRESS_STORAGE_KEY)) {
      logWarn('courses', 'courses.progress_unreadable', 'Your progress could not be read. Reopen Syntax and try again.')
      return null
    }
  } else {
    for (const [courseId, entry] of Object.entries(parsedProgress.map)) {
      state.progress[courseId] = mergeProgressEntries(state.progress[courseId], entry)
    }
  }

  let draftsCorrupted = false
  const parsedDrafts = parseLessonDraftsMap(draftsRead.value)
  if (parsedDrafts.corrupted) {
    draftsCorrupted = true
    if (options?.onCorruptedDrafts === 'fail') return null
    if (options?.onCorruptedDrafts === 'set-aside') {
      setAside(LEGACY_LESSON_DRAFTS_KEY)
    }
  } else if (draftsRead.value !== null) {
    for (const [key, val] of Object.entries(parsedDrafts.map)) {
      state.lessonDrafts[key] = val
    }
  }

  const legacyRecency = parseLegacyRecency(recencyRead.value)
  if (legacyRecency.firstLessonDay) {
    if (!state.firstLessonDay || legacyRecency.firstLessonDay < state.firstLessonDay) {
      state.firstLessonDay = legacyRecency.firstLessonDay
    }
  }
  if (!state.lastFinished && legacyRecency.lastFinished) {
    state.lastFinished = legacyRecency.lastFinished
  }
  for (const [courseId, opened] of Object.entries(legacyRecency.lastOpenedByCourse)) {
    state.progress[courseId] = mergeProgressEntries(state.progress[courseId], {
      completedLessonIds: [],
      lastOpenedLessonId: opened.lessonId,
      lastOpenedAt: opened.at,
      lastPlayedAt: opened.lessonId ? opened.at : null,
      finishedAt: null,
    })
  }

  const legacyActivity = parseLegacyActivity(activityRead.value)
  if (legacyActivity.length > 0) {
    state.activity = deduplicateActivity([...state.activity, ...legacyActivity])
  }

  return { state, draftsCorrupted }
}

function emitEvents(events: { courses?: boolean; activity?: boolean; recency?: boolean }): void {
  if (typeof window === 'undefined') return
  if (events.courses) window.dispatchEvent(new CustomEvent(SITE_COURSES_CHANGED_EVENT))
  if (events.activity) window.dispatchEvent(new CustomEvent(LESSON_ACTIVITY_CHANGED_EVENT))
  if (events.recency) window.dispatchEvent(new CustomEvent(HOME_RECENCY_CHANGED_EVENT))
}

function writeStateInternal(
  state: UnifiedCourseState,
  events: { courses?: boolean; activity?: boolean; recency?: boolean },
): boolean {
  const prevUnified = safeGetItem(COURSE_STATE_STORAGE_KEY)
  const prevProgress = safeGetItem(LEGACY_PROGRESS_STORAGE_KEY)
  const prevActivity = safeGetItem(LEGACY_ACTIVITY_STORAGE_KEY)
  const prevRecency = safeGetItem(LEGACY_RECENCY_STORAGE_KEY)
  const prevDrafts = safeGetItem(LEGACY_LESSON_DRAFTS_KEY)

  const restore = (key: string, prev: { ok: true; value: string | null } | { ok: false }) => {
    if (!prev.ok) return
    try {
      if (prev.value === null) localStorage.removeItem(key)
      else localStorage.setItem(key, prev.value)
    } catch {
      // Best-effort rollback on storage quota failure.
    }
  }

  try {
    const unifiedRaw = JSON.stringify(state)
    const progressRaw = JSON.stringify(state.progress)
    const activityRaw = JSON.stringify({ version: 1, records: deduplicateActivity(state.activity) })
    const recencyRaw = JSON.stringify({
      firstLessonDay: state.firstLessonDay,
      lastFinished: state.lastFinished,
    })
    const shouldWriteDrafts =
      Object.keys(state.lessonDrafts).length > 0 || (prevDrafts.ok && prevDrafts.value !== null)
    const draftsRaw = shouldWriteDrafts ? JSON.stringify(state.lessonDrafts) : null

    if (draftsRaw !== null) {
      localStorage.setItem(LEGACY_LESSON_DRAFTS_KEY, draftsRaw)
    }
    localStorage.setItem(LEGACY_PROGRESS_STORAGE_KEY, progressRaw)
    localStorage.setItem(LEGACY_ACTIVITY_STORAGE_KEY, activityRaw)
    localStorage.setItem(LEGACY_RECENCY_STORAGE_KEY, recencyRaw)
    localStorage.setItem(COURSE_STATE_STORAGE_KEY, unifiedRaw)
    lastMirroredRaw = {
      progress: progressRaw,
      activity: activityRaw,
      recency: recencyRaw,
      drafts: draftsRaw,
    }
    emitEvents(events)
    return true
  } catch {
    restore(COURSE_STATE_STORAGE_KEY, prevUnified)
    restore(LEGACY_PROGRESS_STORAGE_KEY, prevProgress)
    restore(LEGACY_ACTIVITY_STORAGE_KEY, prevActivity)
    restore(LEGACY_RECENCY_STORAGE_KEY, prevRecency)
    restore(LEGACY_LESSON_DRAFTS_KEY, prevDrafts)
    logWarn(
      'courses',
      'courses.progress_write_failed',
      'Could not save course progress. Check the space on this device and try again.',
    )
    return false
  }
}

/**
 * Reads the authoritative unified course state, losslessly merging any unmigrated legacy keys.
 */
export function readUnifiedCourseState(): UnifiedCourseState {
  return readStateInternal()?.state ?? emptyState()
}

/**
 * Explicitly migrates all legacy progress, recency, activity, and lesson draft keys into
 * `syntax.course.state.v1` without dropping any finished lesson, draft, timestamp, or diary day.
 */
export function migrateLegacyCourseState(): UnifiedCourseState {
  const result = readStateInternal()
  if (!result) return emptyState()
  const { state } = result
  const hasData =
    Object.keys(state.progress).length > 0 ||
    state.activity.length > 0 ||
    Object.keys(state.lessonDrafts).length > 0 ||
    state.firstLessonDay !== null ||
    state.lastFinished !== null
  if (hasData) {
    writeStateInternal(state, {})
  }
  return state
}

export function readAllUnifiedProgress(): Record<string, SiteCourseProgress> {
  return readUnifiedCourseState().progress
}

export function readUnifiedCourseProgress(courseId: string): SiteCourseProgress {
  const map = readAllUnifiedProgress()
  return map[courseId] ?? emptyProgress()
}

/**
 * Records that a learner actually opened/played a lesson. Updates both `lastPlayedAt` and `lastOpenedAt`.
 */
export function recordLessonPlayed(courseId: string, lessonId: string, at: number = Date.now()): boolean {
  const trimmedCourse = courseId.trim()
  const trimmedLesson = lessonId.trim()
  if (!trimmedCourse || !trimmedLesson) return false
  const result = readStateInternal()
  if (!result) return false
  const { state } = result
  const prev = state.progress[trimmedCourse] ?? emptyProgress()
  state.progress[trimmedCourse] = {
    ...prev,
    lastOpenedLessonId: trimmedLesson,
    lastOpenedAt: at,
    lastPlayedAt: at,
  }
  const recencyChanged = state.firstLessonDay === null
  if (recencyChanged) {
    state.firstLessonDay = toLocalDayKey(new Date(at))
  }
  return writeStateInternal(state, { courses: true, recency: recencyChanged })
}

/**
 * Records that a learner viewed a course overview without starting a lesson.
 * Updates `lastOpenedAt` while preserving `lastPlayedAt` untouched.
 */
export function recordCourseViewed(courseId: string, at: number = Date.now()): boolean {
  const trimmedCourse = courseId.trim()
  if (!trimmedCourse) return false
  const result = readStateInternal()
  if (!result) return false
  const { state } = result
  const prev = state.progress[trimmedCourse] ?? emptyProgress()
  state.progress[trimmedCourse] = {
    ...prev,
    lastOpenedAt: at,
  }
  const recencyChanged = state.firstLessonDay === null
  if (recencyChanged) {
    state.firstLessonDay = toLocalDayKey(new Date(at))
  }
  return writeStateInternal(state, { courses: true, recency: recencyChanged })
}

/**
 * Marks a lesson finished in both course progress and the activity diary in one write.
 */
export function recordLessonFinishedInState(
  courseId: string,
  lessonId: string,
  totalLessons: number,
  localDay?: string,
  at: number = Date.now(),
): boolean {
  const trimmedCourse = courseId.trim()
  const trimmedLesson = lessonId.trim()
  if (!trimmedCourse || !trimmedLesson) return false
  const result = readStateInternal()
  if (!result) return false
  const { state } = result
  const prev = state.progress[trimmedCourse] ?? emptyProgress()
  const completed = Array.from(new Set([...prev.completedLessonIds, trimmedLesson]))
  const isFinished = totalLessons > 0 && completed.length >= totalLessons
  state.progress[trimmedCourse] = {
    completedLessonIds: completed,
    lastOpenedLessonId: trimmedLesson,
    lastOpenedAt: at,
    lastPlayedAt: at,
    finishedAt: isFinished ? (prev.finishedAt ?? at) : prev.finishedAt,
  }

  const day = localDay && DAY_KEY_RE.test(localDay) ? localDay : toLocalDayKey(new Date(at))
  const nextRecord: LessonFinishRecord = {
    courseId: trimmedCourse,
    lessonId: trimmedLesson,
    localDay: day,
  }
  const nextKey = lessonActivityRecordKey(nextRecord)
  const hadActivity = state.activity.some(rec => lessonActivityRecordKey(rec) === nextKey)
  if (!hadActivity) {
    state.activity = [...state.activity, nextRecord]
  }
  return writeStateInternal(state, { courses: true, activity: !hadActivity })
}

export function recordActivityFinishOnly(input: {
  courseId: string
  lessonId: string
  localDay?: string
}): boolean {
  const courseId = input.courseId.trim()
  const lessonId = input.lessonId.trim()
  if (!courseId || !lessonId) return false
  const result = readStateInternal()
  if (!result) return false
  const { state } = result
  const localDay =
    input.localDay && DAY_KEY_RE.test(input.localDay) ? input.localDay : toLocalDayKey()
  const nextRecord: LessonFinishRecord = { courseId, lessonId, localDay }
  const nextKey = lessonActivityRecordKey(nextRecord)
  if (state.activity.some(rec => lessonActivityRecordKey(rec) === nextKey)) {
    return false
  }
  state.activity = [...state.activity, nextRecord]
  return writeStateInternal(state, { activity: true })
}

/**
 * Reads all in-progress lesson drafts for a course from the unified store.
 * If the legacy drafts key is corrupted, moves it aside and reports `corrupted: true`.
 */
export function readCourseLessonDraftsFromState(courseId: string): {
  drafts: Record<string, unknown>
  corrupted: boolean
} {
  const result = readStateInternal({ onCorruptedDrafts: 'set-aside' })
  if (!result) return { drafts: Object.create(null), corrupted: true }
  const drafts: Record<string, unknown> = Object.create(null)
  const prefix = courseId + '/'
  for (const [key, val] of Object.entries(result.state.lessonDrafts)) {
    if (key.startsWith(prefix)) {
      drafts[key.slice(prefix.length)] = val
    }
  }
  return { drafts, corrupted: result.draftsCorrupted }
}

/** Reads one lesson's saved draft from the unified store, or undefined if none exists. */
export function readLessonDraftFromState(courseId: string, lessonId: string): unknown {
  const result = readStateInternal()
  if (!result) return undefined
  return result.state.lessonDrafts[`${courseId}/${lessonId}`]
}

/** Saves one lesson's in-progress draft into the unified store and mirrors `syntax.lesson.loop.v1`. */
export function writeLessonDraftInState(
  courseId: string,
  lessonId: string,
  save: unknown,
): boolean {
  const result = readStateInternal({ onCorruptedDrafts: 'fail' })
  if (!result) return false
  const { state } = result
  state.lessonDrafts[`${courseId}/${lessonId}`] = save
  return writeStateInternal(state, {})
}

export function deleteCourseProgressFromState(courseId: string): boolean {
  const result = readStateInternal({ onCorruptedDrafts: 'fail' })
  if (!result) return false
  const { state } = result
  delete state.progress[courseId]
  const prefix = courseId + '/'
  for (const key of Object.keys(state.lessonDrafts)) {
    if (key.startsWith(prefix)) delete state.lessonDrafts[key]
  }
  return writeStateInternal(state, { courses: true })
}

export function deleteCourseActivityFromState(courseId: string): boolean {
  const result = readStateInternal()
  if (!result) return false
  const { state } = result
  const filtered = state.activity.filter(rec => rec.courseId !== courseId)
  if (filtered.length === state.activity.length) return false
  state.activity = filtered
  return writeStateInternal(state, { activity: true })
}

export function mergeRemoteProgressIntoState(
  remoteMap: Record<
    string,
    {
      completedLessonIds: string[]
      lastOpenedLessonId?: string | null
      lastOpenedAt?: number | null
      lastPlayedAt?: number | null
      finishedAt?: number | null
    }
  >,
): boolean {
  const result = readStateInternal()
  if (!result) return false
  const { state } = result
  let changed = false

  for (const [courseId, remote] of Object.entries(remoteMap)) {
    const prev = state.progress[courseId]
    const incoming = parseProgressEntry(remote)
    if (!incoming) continue
    const nextEntry = mergeProgressEntries(prev, incoming)
    if (
      !prev ||
      prev.completedLessonIds.length !== nextEntry.completedLessonIds.length ||
      prev.lastOpenedAt !== nextEntry.lastOpenedAt ||
      prev.lastOpenedLessonId !== nextEntry.lastOpenedLessonId ||
      (prev.lastPlayedAt ?? null) !== (nextEntry.lastPlayedAt ?? null) ||
      prev.finishedAt !== nextEntry.finishedAt
    ) {
      state.progress[courseId] = nextEntry
      changed = true
    }
  }

  if (changed) {
    return writeStateInternal(state, { courses: true })
  }
  return false
}

export function mergeRemoteActivityIntoState(remoteRecords: readonly LessonFinishRecord[]): boolean {
  if (remoteRecords.length === 0) return false
  const result = readStateInternal()
  if (!result) return false
  const { state } = result
  const existingKeys = new Set(state.activity.map(lessonActivityRecordKey))
  const additions = remoteRecords.filter(
    rec => isValidActivityRecord(rec) && !existingKeys.has(lessonActivityRecordKey(rec)),
  )
  if (additions.length === 0) return false
  state.activity = [...state.activity, ...additions]
  return writeStateInternal(state, { activity: true })
}

export function readUnifiedHomeRecency(): HomeRecencyState {
  const state = readUnifiedCourseState()
  return {
    firstLessonDay: state.firstLessonDay,
    lastFinished: state.lastFinished,
  }
}

export function recordFirstLessonDayInState(): void {
  const result = readStateInternal()
  if (!result || result.state.firstLessonDay) return
  result.state.firstLessonDay = toLocalDayKey()
  writeStateInternal(result.state, { recency: true })
}

export function mergeRemoteFirstLessonDayInState(day: string | null | undefined): boolean {
  if (!day || !DAY_KEY_RE.test(day)) return false
  const result = readStateInternal()
  if (!result) return false
  const current = result.state.firstLessonDay
  if (current && current <= day) return false
  result.state.firstLessonDay = day
  return writeStateInternal(result.state, { recency: true })
}

export function recordRecentFinishTransitionInState(info: RecentFinishTransition): void {
  const result = readStateInternal()
  if (!result) return
  const { state } = result
  const today = toLocalDayKey()
  state.firstLessonDay = state.firstLessonDay ?? today
  state.lastFinished = info
  writeStateInternal(state, { recency: true })
}

export function consumeRecentFinishTransitionInState(courseId: string): RecentFinishTransition | null {
  const result = readStateInternal()
  const matched = result?.state.lastFinished
  if (!result || !matched || matched.courseId !== courseId) return null
  const { state } = result
  const isFresh = Date.now() - matched.at < 10 * 60 * 1000
  state.lastFinished = null
  writeStateInternal(state, { recency: true })
  return isFresh ? matched : null
}

export function clearUnifiedCourseState(options?: {
  keepProgress?: boolean
  keepActivityAndRecency?: boolean
}): void {
  try {
    if (!options?.keepProgress && !options?.keepActivityAndRecency) {
      localStorage.removeItem(COURSE_STATE_STORAGE_KEY)
      localStorage.removeItem(LEGACY_PROGRESS_STORAGE_KEY)
      localStorage.removeItem(LEGACY_ACTIVITY_STORAGE_KEY)
      localStorage.removeItem(LEGACY_RECENCY_STORAGE_KEY)
      localStorage.removeItem(LEGACY_LESSON_DRAFTS_KEY)
      lastMirroredRaw = null
      emitEvents({ courses: true, activity: true, recency: true })
      return
    }
    const state = readStateInternal()?.state ?? emptyState()
    if (!options.keepProgress) {
      state.progress = Object.create(null)
      state.lessonDrafts = Object.create(null)
      localStorage.removeItem(LEGACY_LESSON_DRAFTS_KEY)
    }
    if (!options.keepActivityAndRecency) {
      state.activity = []
      state.firstLessonDay = null
      state.lastFinished = null
    }
    writeStateInternal(state, {
      courses: !options.keepProgress,
      activity: !options.keepActivityAndRecency,
      recency: !options.keepActivityAndRecency,
    })
  } catch {
    // Ignore storage errors.
  }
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
