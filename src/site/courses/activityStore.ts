import {
  deduplicateActivity,
  readUnifiedCourseState,
  readUnifiedCourseStateOrThrow,
  type LessonFinishRecord,
} from './courseStateStore'
import { toLocalDayKey } from './days'

export interface LessonActivityReadResult {
  records: LessonFinishRecord[]
  staleFallback?: boolean
}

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
