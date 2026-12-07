import { readSavedActivity } from './activity'
import { isBackendApiEnabled } from './apiMode'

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
  lastOpenedByCourse: Record<string, { at: number; lessonId?: string }>
  lastFinished: RecentFinishTransition | null
}

export interface LessonActivityReadResult {
  records: LessonFinishRecord[]
  staleFallback?: boolean
}

export const LESSON_ACTIVITY_STORAGE_KEY = 'syntax.lesson-activity.v1'
export const HOME_RECENCY_STORAGE_KEY = 'syntax.home.recency.v1'
export const LESSON_ACTIVITY_EVENT = 'syntax:lesson-activity-changed'
export const HOME_RECENCY_EVENT = 'syntax:home-recency-changed'

const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/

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

/**
 * Deduplicates lesson finish records by (courseId, lessonId, localDay) and
 * excludes records dated after todayKey until that local date arrives.
 */
export function filterActivityRecordsUpToToday(
  records: readonly LessonFinishRecord[],
  todayKey: string = toLocalDayKey(),
): LessonFinishRecord[] {
  const unique = deduplicateRecords([...records])
  return unique.filter(rec => rec.localDay <= todayKey)
}

export function lessonActivityRecordKey(record: LessonFinishRecord): string {
  return `${record.courseId}::${record.lessonId}::${record.localDay}`
}

function isValidRecord(value: unknown): value is LessonFinishRecord {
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

function deduplicateRecords(records: LessonFinishRecord[]): LessonFinishRecord[] {
  const map = new Map<string, LessonFinishRecord>()
  for (const rec of records) {
    if (!isValidRecord(rec)) continue
    map.set(lessonActivityRecordKey(rec), rec)
  }
  return Array.from(map.values())
}

export function readLocalLessonActivityRecords(): LessonFinishRecord[] {
  try {
    const raw = localStorage.getItem(LESSON_ACTIVITY_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed)) {
      return deduplicateRecords(parsed.filter(isValidRecord))
    }
    if (parsed && typeof parsed === 'object' && 'records' in parsed) {
      const candidate = (parsed as { records?: unknown }).records
      if (Array.isArray(candidate)) {
        return deduplicateRecords(candidate.filter(isValidRecord))
      }
    }
  } catch {
    // Corrupted or unavailable storage falls back cleanly to empty.
  }
  return []
}

function writeLocalLessonActivityRecords(records: LessonFinishRecord[]): boolean {
  try {
    const payload = { version: 1, records: deduplicateRecords(records) }
    localStorage.setItem(LESSON_ACTIVITY_STORAGE_KEY, JSON.stringify(payload))
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(LESSON_ACTIVITY_EVENT))
    }
    return true
  } catch {
    return false
  }
}

/**
 * Single offline-first commit function for recording a real unfinished-to-finished
 * lesson transition. Collapses replays and duplicate writes to one record per
 * (courseId, lessonId, localDay).
 */
export function recordLessonFinish(input: {
  courseId: string
  lessonId: string
  localDay?: string
}): boolean {
  const courseId = input.courseId.trim()
  const lessonId = input.lessonId.trim()
  if (!courseId || !lessonId) return false
  const localDay =
    input.localDay && DAY_KEY_RE.test(input.localDay) ? input.localDay : toLocalDayKey()
  const nextRecord: LessonFinishRecord = { courseId, lessonId, localDay }
  const nextKey = lessonActivityRecordKey(nextRecord)

  const existing = readLocalLessonActivityRecords()
  if (existing.some(rec => lessonActivityRecordKey(rec) === nextKey)) {
    return false
  }
  return writeLocalLessonActivityRecords([...existing, nextRecord])
}

/**
 * Removes all saved activity records for a course when the learner explicitly
 * deletes that course's saved learning data.
 */
export function deleteCourseLessonActivity(courseId: string): void {
  const existing = readLocalLessonActivityRecords()
  const filtered = existing.filter(rec => rec.courseId !== courseId)
  if (filtered.length !== existing.length) {
    writeLocalLessonActivityRecords(filtered)
  }
}

export interface ReadLessonActivityOptions {
  /** When true, storage read failures throw instead of silently returning empty. */
  throwOnStorageError?: boolean
}

/**
 * Reads durable lesson finish records, combining the local keyed store with
 * any dated backend receipts when the backend API is enabled.
 */
export async function readLessonActivity(
  signal?: AbortSignal,
  options?: ReadLessonActivityOptions,
): Promise<LessonActivityReadResult> {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError')
  }

  let localRecords: LessonFinishRecord[]
  if (options?.throwOnStorageError) {
    const raw = localStorage.getItem(LESSON_ACTIVITY_STORAGE_KEY)
    if (!raw) {
      localRecords = []
    } else {
      const parsed = JSON.parse(raw) as unknown
      if (Array.isArray(parsed)) {
        localRecords = deduplicateRecords(parsed.filter(isValidRecord))
      } else if (parsed && typeof parsed === 'object' && 'records' in parsed) {
        const candidate = (parsed as { records?: unknown }).records
        localRecords = Array.isArray(candidate)
          ? deduplicateRecords(candidate.filter(isValidRecord))
          : []
      } else {
        localRecords = []
      }
    }
  } else {
    localRecords = readLocalLessonActivityRecords()
  }

  if (!isBackendApiEnabled()) {
    return { records: localRecords }
  }

  try {
    const controller = new AbortController()
    const onAbort = () => controller.abort()
    signal?.addEventListener('abort', onAbort)
    try {
      const saved = await readSavedActivity(controller.signal)
      const merged: LessonFinishRecord[] = [...localRecords]
      for (const receipt of saved.records) {
        const savedDate = new Date(receipt.savedAt)
        if (!Number.isFinite(savedDate.getTime())) continue
        const localDay = toLocalDayKey(savedDate)
        for (const content of receipt.progress.contents) {
          if (content.kind === 'lesson' && content.completed) {
            merged.push({
              courseId: content.courseSlug,
              lessonId: content.slug,
              localDay,
            })
          }
        }
      }
      return { records: deduplicateRecords(merged) }
    } finally {
      signal?.removeEventListener('abort', onAbort)
    }
  } catch (err) {
    if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
      throw err
    }
    if (localRecords.length > 0) {
      return { records: localRecords, staleFallback: true }
    }
    return { records: localRecords }
  }
}

export function countRecordsByLocalDay(records: readonly LessonFinishRecord[]): Record<string, number> {
  const unique = deduplicateRecords([...records])
  const counts: Record<string, number> = {}
  for (const rec of unique) {
    counts[rec.localDay] = (counts[rec.localDay] ?? 0) + 1
  }
  return counts
}

export function readHomeRecency(): HomeRecencyState {
  const fallback: HomeRecencyState = {
    firstLessonDay: null,
    lastOpenedByCourse: {},
    lastFinished: null,
  }
  try {
    const raw = localStorage.getItem(HOME_RECENCY_STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<HomeRecencyState> | null
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback
    const firstLessonDay =
      typeof parsed.firstLessonDay === 'string' && DAY_KEY_RE.test(parsed.firstLessonDay)
        ? parsed.firstLessonDay
        : null
    const lastOpenedByCourse: HomeRecencyState['lastOpenedByCourse'] = {}
    if (
      parsed.lastOpenedByCourse &&
      typeof parsed.lastOpenedByCourse === 'object' &&
      !Array.isArray(parsed.lastOpenedByCourse)
    ) {
      for (const [key, val] of Object.entries(parsed.lastOpenedByCourse)) {
        if (val && typeof val === 'object' && typeof val.at === 'number') {
          lastOpenedByCourse[key] = {
            at: val.at,
            ...(typeof val.lessonId === 'string' ? { lessonId: val.lessonId } : {}),
          }
        }
      }
    }
    const lf = parsed.lastFinished
    const lastFinished =
      lf &&
      typeof lf === 'object' &&
      typeof lf.courseId === 'string' &&
      typeof lf.lessonId === 'string' &&
      typeof lf.prevLessonTitle === 'string' &&
      typeof lf.prevCompletedCount === 'number' &&
      typeof lf.at === 'number'
        ? lf
        : null
    return { firstLessonDay, lastOpenedByCourse, lastFinished }
  } catch {
    return fallback
  }
}

function writeHomeRecency(next: HomeRecencyState): void {
  try {
    localStorage.setItem(HOME_RECENCY_STORAGE_KEY, JSON.stringify(next))
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(HOME_RECENCY_EVENT))
    }
  } catch {
    // ignore storage quota errors
  }
}

export function recordCourseOpened(courseId: string, lessonId?: string): void {
  const trimmed = courseId.trim()
  if (!trimmed) return
  const prev = readHomeRecency()
  const today = toLocalDayKey()
  const next: HomeRecencyState = {
    firstLessonDay: prev.firstLessonDay ?? today,
    lastOpenedByCourse: {
      ...prev.lastOpenedByCourse,
      [trimmed]: {
        at: Date.now(),
        ...(lessonId ? { lessonId } : {}),
      },
    },
    lastFinished: prev.lastFinished,
  }
  writeHomeRecency(next)
}

export function recordRecentFinishTransition(info: RecentFinishTransition): void {
  const prev = readHomeRecency()
  const today = toLocalDayKey()
  writeHomeRecency({
    firstLessonDay: prev.firstLessonDay ?? today,
    lastOpenedByCourse: {
      ...prev.lastOpenedByCourse,
      [info.courseId]: {
        at: info.at,
        lessonId: info.lessonId,
      },
    },
    lastFinished: info,
  })
}

export function consumeRecentFinishTransition(courseId: string): RecentFinishTransition | null {
  const prev = readHomeRecency()
  if (!prev.lastFinished || prev.lastFinished.courseId !== courseId) return null
  // Only animate if the learner returned shortly after finishing (within 10 minutes).
  const isFresh = Date.now() - prev.lastFinished.at < 10 * 60 * 1000
  const matched = prev.lastFinished
  writeHomeRecency({
    ...prev,
    lastFinished: null,
  })
  return isFresh ? matched : null
}
