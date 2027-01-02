import { getNextLessonForCourse } from '../courses'
import { daysAgo } from '../courses/days'
import { getCourseState } from './libraryModel'
import type { YourLesson } from './yours'

const NEW_DAYS = 7
/** A course touched this lately stands in sight, and so many do. */
const NEAR_DAYS = 14
const NEAR_MOST = 5
/** After a long time away there is still something in sight. */
const NEAR_LEAST = 3

export interface Shelves {
  /** The one you were doing, or else the one that came last. */
  first: YourLesson | null
  near: YourLesson[]
  older: YourLesson[]
  finished: YourLesson[]
}

const isFinished = ({ course }: YourLesson) => getCourseState(course) === 'finished'
const isBegun = ({ course }: YourLesson) => getCourseState(course) === 'in-progress'
/** A time ahead of this device's clock came from another device, and is now. */
const touched = ({ course }: YourLesson, now: number) => Math.min(now, Math.max(course.addedAt, course.lastOpenedAt ?? 0))

/** Every course in one place: the one you were doing, the few you had in your hands lately, and what need not be seen. */
export function shelvesOf(lessons: readonly YourLesson[], now: number): Shelves {
  const lately = (a: YourLesson, b: YourLesson) => touched(b, now) - touched(a, now)
  const on = lessons.filter(lesson => !isFinished(lesson) && !lesson.course.disabled).sort(lately)
  const first = on.filter(isBegun).sort((a, b) => (b.course.lastOpenedAt ?? 0) - (a.course.lastOpenedAt ?? 0))[0] ?? on[0] ?? null
  const rest = on.filter(lesson => lesson !== first)
  const recent = rest.filter(lesson => daysAgo(touched(lesson, now), now) < NEAR_DAYS).slice(0, NEAR_MOST)
  const near = recent.length < NEAR_LEAST ? rest.slice(0, NEAR_LEAST) : recent
  return {
    first,
    near,
    older: [...rest.filter(lesson => !near.includes(lesson)), ...lessons.filter(lesson => !isFinished(lesson) && lesson.course.disabled)],
    finished: lessons.filter(isFinished).sort((a, b) => (b.course.finishedAt ?? touched(b, now)) - (a.course.finishedAt ?? touched(a, now))),
  }
}

export interface Said {
  words: string
  /** It says why the course stands here, and not only where you are in it. */
  tag?: boolean
}

/** The few words under a course's name. */
export function courseWords({ site, course, newLessons }: YourLesson, now: number): Said {
  const { totalLessons: total } = course
  const state = getCourseState(course)
  if (course.disabled) return { words: 'Turned Off' }
  if (total === 0) return { words: 'No Lessons Yet' }
  if (state === 'in-progress') return newLessons > 0
    ? { words: newLessons === 1 ? '1 New Lesson' : `${newLessons} New Lessons`, tag: true }
    : { words: `Lesson ${getNextLessonForCourse(site).lessonNumber} of ${total}` }
  if (state === 'not-started' && daysAgo(course.addedAt, now) < NEW_DAYS) return { words: 'Recently Added', tag: true }
  return { words: total === 1 ? '1 Lesson' : `${total} Lessons` }
}
