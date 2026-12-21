import {
  HOME_RECENCY_CHANGED_EVENT,
  LEGACY_ACTIVITY_STORAGE_KEY,
  LEGACY_RECENCY_STORAGE_KEY,
  LESSON_ACTIVITY_CHANGED_EVENT,
  clearUnifiedCourseState,
  consumeRecentFinishTransitionInState,
  deleteCourseActivityFromState,
  formatUtcDayKey,
  lessonActivityRecordKey,
  mergeRemoteActivityIntoState,
  parseLocalDayKey,
  readUnifiedCourseState,
  readUnifiedHomeRecency,
  recordActivityFinishOnly,
  recordFirstLessonDayInState,
  recordRecentFinishTransitionInState,
  toLocalDayKey,
  type HomeRecencyState,
  type LessonFinishRecord,
  type RecentFinishTransition,
} from './courseStateStore'

export type { HomeRecencyState, LessonFinishRecord, RecentFinishTransition }
export { formatUtcDayKey, lessonActivityRecordKey, parseLocalDayKey, toLocalDayKey }

export interface LessonActivityReadResult {
  records: LessonFinishRecord[]
  staleFallback?: boolean
}

export const LESSON_ACTIVITY_STORAGE_KEY = LEGACY_ACTIVITY_STORAGE_KEY
export const HOME_RECENCY_STORAGE_KEY = LEGACY_RECENCY_STORAGE_KEY
export const LESSON_ACTIVITY_EVENT = LESSON_ACTIVITY_CHANGED_EVENT
export const HOME_RECENCY_EVENT = HOME_RECENCY_CHANGED_EVENT

const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/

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

function deduplicateRecords(records: readonly LessonFinishRecord[]): LessonFinishRecord[] {
  const map = new Map<string, LessonFinishRecord>()
  for (const rec of records) {
    if (!isValidRecord(rec)) continue
    map.set(lessonActivityRecordKey(rec), rec)
  }
  return Array.from(map.values())
}

/**
 * Deduplicates lesson finish records by (courseId, lessonId, localDay) and
 * excludes records dated after todayKey until that local date arrives.
 */
export function filterActivityRecordsUpToToday(
  records: readonly LessonFinishRecord[],
  todayKey: string = toLocalDayKey(),
): LessonFinishRecord[] {
  const unique = deduplicateRecords(records)
  return unique.filter(rec => rec.localDay <= todayKey)
}

/** Throws when stored activity JSON is unreadable, for callers with throwOnStorageError. */
function parseRawActivityOrThrow(): LessonFinishRecord[] {
  const raw = localStorage.getItem(LESSON_ACTIVITY_STORAGE_KEY)
  if (!raw) return readUnifiedCourseState().activity
  const records = (JSON.parse(raw) as { records?: unknown } | null)?.records
  return Array.isArray(records) ? deduplicateRecords(records.filter(isValidRecord)) : []
}

export function readLocalLessonActivityRecords(): LessonFinishRecord[] {
  return readUnifiedCourseState().activity
}

/**
 * Records a finished lesson on this device. Collapses replays and duplicate
 * writes to one record per (courseId, lessonId, localDay).
 */
export function recordLessonFinish(input: {
  courseId: string
  lessonId: string
  localDay?: string
}): boolean {
  return recordActivityFinishOnly(input)
}

/**
 * Removes all saved activity records for a course when the learner deletes
 * that course's saved learning data.
 */
export function deleteCourseLessonActivity(courseId: string): void {
  deleteCourseActivityFromState(courseId)
}

export function mergeRemoteLessonActivityRecords(remoteRecords: readonly LessonFinishRecord[]): void {
  mergeRemoteActivityIntoState(remoteRecords)
}

export function clearAllLocalActivityAndRecency(): void {
  clearUnifiedCourseState({ keepProgress: true })
}

export interface ReadLessonActivityOptions {
  /** When true, storage read failures throw instead of silently returning empty. */
  throwOnStorageError?: boolean
}

export async function readLessonActivity(
  signal?: AbortSignal,
  options?: ReadLessonActivityOptions,
): Promise<LessonActivityReadResult> {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError')
  }

  return {
    records: options?.throwOnStorageError
      ? parseRawActivityOrThrow()
      : readLocalLessonActivityRecords(),
  }
}

export function countRecordsByLocalDay(
  records: readonly LessonFinishRecord[],
): Record<string, number> {
  const unique = deduplicateRecords(records)
  const counts: Record<string, number> = {}
  for (const rec of unique) {
    counts[rec.localDay] = (counts[rec.localDay] ?? 0) + 1
  }
  return counts
}

export function readHomeRecency(): HomeRecencyState {
  return readUnifiedHomeRecency()
}

/** Keeps the day a course was first opened on this device. */
export function recordFirstLessonDay(): void {
  recordFirstLessonDayInState()
}

export function recordRecentFinishTransition(info: RecentFinishTransition): void {
  recordRecentFinishTransitionInState(info)
}

export function consumeRecentFinishTransition(courseId: string): RecentFinishTransition | null {
  return consumeRecentFinishTransitionInState(courseId)
}
