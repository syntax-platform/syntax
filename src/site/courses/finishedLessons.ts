import {
  parseLocalDayKey,
  toLocalDayKey,
  type LessonFinishRecord,
} from './activityStore'
import type { SiteCourse } from './types'

/**
 * One source of truth for finished lessons.
 *
 * A course's progress (its completedLessonIds) says which lessons are
 * finished. The activity log only says on which day each one was finished.
 * Every screen that counts finished lessons (Profile's progress, summary,
 * timeline and charts, Home's streak) reads the records this module returns,
 * so all of them count the same lessons:
 *
 * - exactly one record per finished lesson of an enabled course, on the day
 *   it was first finished;
 * - no record for a lesson that is not finished, for a course that is off
 *   or gone, or dated after today;
 * - a finished lesson with no record in the log (finished before the log
 *   existed, or synced from another device without its log) is dated on the
 *   course's finish or last-opened day, or today when neither is known.
 *
 * So a course can never show more finishes than it has lessons, and the
 * timeline's total always equals the lessons finished in "Your Progress".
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

  // Earliest recorded day for each finished lesson.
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
  const at = course.progress.finishedAt ?? course.progress.lastOpenedAt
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
