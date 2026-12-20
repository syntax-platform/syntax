import type { CourseCoverHue } from '../library/libraryModel'
import { finishedLessonCount, type SiteCourse } from '../courses'

/** A pouch of cards: one card for each course of a subject. */
export interface AccoladePocket {
  id: string
  title: string
  hue: CourseCoverHue
  /** The courses whose cards you have first, then the rest in their own order. */
  courses: SiteCourse[]
  earned: number
}

const SUBJECT_HUES: Readonly<Record<string, CourseCoverHue>> = {
  Math: 'blue',
  Science: 'orange',
  Computing: 'emerald',
  Data: 'violet',
  English: 'rose',
}

export function isEarned(course: SiteCourse): boolean {
  return course.lessons.length > 0 && finishedLessonCount(course) >= course.lessons.length
}

const earnedAt = (course: SiteCourse) => (isEarned(course) ? course.progress.finishedAt ?? course.progress.lastOpenedAt ?? 1 : 0)
const newest = (pocket: AccoladePocket) => Math.max(0, ...pocket.courses.map(earnedAt))
const byNewest = (a: AccoladePocket, b: AccoladePocket) => newest(b) - newest(a)

function pocketOf(about: Pick<AccoladePocket, 'id' | 'title' | 'hue'>, courses: readonly SiteCourse[]): AccoladePocket {
  const have = courses.filter(isEarned)
  return { ...about, courses: [...have, ...courses.filter(course => !isEarned(course))], earned: have.length }
}

/** A pocket for each subject, the newest card first. Every course is counted once. */
export function readAccoladePockets(all: readonly SiteCourse[]) {
  const count = { earned: all.filter(isEarned).length, total: all.length }
  const bySubject = new Map<string, SiteCourse[]>()
  for (const course of all) {
    const subject = course.subject?.trim() || 'More Lessons'
    bySubject.set(subject, [...(bySubject.get(subject) ?? []), course])
  }
  const pockets = [...bySubject].map(([subject, courses]) =>
    pocketOf(
      {
        id: `topic-${subject.toLowerCase().replace(/\s+/g, '-')}`,
        title: subject,
        hue: SUBJECT_HUES[subject] ?? 'blue',
      },
      courses,
    ),
  )
  return { pockets: pockets.sort(byNewest), ...count }
}
