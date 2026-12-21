import {
  HOME_RECENCY_CHANGED_EVENT,
  LEGACY_ACTIVITY_STORAGE_KEY,
  LEGACY_RECENCY_STORAGE_KEY,
  LESSON_ACTIVITY_CHANGED_EVENT,
  consumeRecentFinishTransitionInState,
  deduplicateActivity,
  deleteCourseActivityFromState,
  formatUtcDayKey,
  lessonActivityRecordKey,
  parseLocalDayKey,
  readUnifiedCourseState,
  readUnifiedCourseStateOrThrow,
  readUnifiedHomeRecency,
  recordActivityFinishOnly,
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

/**
 * Deduplicates lesson finish records by (courseId, lessonId, localDay) and
 * excludes records dated after todayKey until that local date arrives.
 */
export function filterActivityRecordsUpToToday(
  records: readonly LessonFinishRecord[],
  todayKey: string = toLocalDayKey(),
): LessonFinishRecord[] {
  const unique = deduplicateActivity(records)
  return unique.filter(rec => rec.localDay <= todayKey)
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
    records: (options?.throwOnStorageError ? readUnifiedCourseStateOrThrow() : readUnifiedCourseState()).activity,
  }
}

export function countRecordsByLocalDay(
  records: readonly LessonFinishRecord[],
): Record<string, number> {
  const unique = deduplicateActivity(records)
  const counts: Record<string, number> = {}
  for (const rec of unique) {
    counts[rec.localDay] = (counts[rec.localDay] ?? 0) + 1
  }
  return counts
}

export function readHomeRecency(): HomeRecencyState {
  return readUnifiedHomeRecency()
}

export function recordRecentFinishTransition(info: RecentFinishTransition): void {
  recordRecentFinishTransitionInState(info)
}

export function consumeRecentFinishTransition(courseId: string): RecentFinishTransition | null {
  return consumeRecentFinishTransitionInState(courseId)
}
