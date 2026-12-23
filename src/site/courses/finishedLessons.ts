import { deduplicateActivity, readUnifiedCourseState, type LessonFinishRecord } from './courseStateStore'
import { parseLocalDayKey, toLocalDayKey } from './days'
import type { SiteCourse } from './types'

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
