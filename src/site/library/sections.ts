import { getNextLessonForCourse } from '../courses'
import { dayInWords, daysAgo } from '../courses/days'
import { getCourseState } from './libraryModel'
import type { YourLesson } from './yours'

const HOUR_MS = 3_600_000

/** How long a course stands in each place, and how many may. So a day of making many never hides the ones you were in. */
const JUST_MADE_MS = HOUR_MS
const JUST_MADE_MOST = 3
const RECENT_DAYS = 7
const CONTINUE_MS = 14 * 24 * HOUR_MS
const CONTINUE_MOST = 4

export interface LibraryGroup {
  id: string
  title: string
  lessons: YourLesson[]
}

/** A time ahead of this device's clock came from another device, and is now. */
const since = (at: number | null, now: number) => Math.max(0, now - (at ?? 0))
const isUnopened = ({ course }: YourLesson) => getCourseState(course) === 'not-started'
const isJustMade = (lesson: YourLesson, now: number) => isUnopened(lesson) && since(lesson.course.addedAt, now) < JUST_MADE_MS
const isRecent = (lesson: YourLesson, now: number) => isUnopened(lesson) && daysAgo(lesson.course.addedAt, now) < RECENT_DAYS
const isMade = (lesson: YourLesson) => lesson.origin === 'you'

/**
 * The Library by what you would do next with each course, and each in one place only: what was just made for you, what
 * you are in the middle of, what you have not opened yet, and then the rest. Given in the order of Continue First.
 */
export function sectionsOf(lessons: readonly YourLesson[], now: number): LibraryGroup[] {
  const on = lessons.filter(lesson => !lesson.course.disabled)
  const unopened = on.filter(isUnopened).sort((a, b) => b.course.addedAt - a.course.addedAt)
  const begun = on.filter(({ course }) => getCourseState(course) === 'in-progress').sort((a, b) => (b.course.lastOpenedAt ?? 0) - (a.course.lastOpenedAt ?? 0))

  const justMade = unopened.filter(lesson => isJustMade(lesson, now)).slice(0, JUST_MADE_MOST)
  const recent = unopened.filter(lesson => !justMade.includes(lesson) && isRecent(lesson, now))
  const lately = begun.filter(({ course }) => since(course.lastOpenedAt, now) <= CONTINUE_MS)
  // After a long time away there is still something to continue.
  const current = lately.length > 0 ? lately : begun.slice(0, 1)
  const going = [...current, ...begun.filter(lesson => lesson.newLessons > 0 && !current.includes(lesson))].slice(0, CONTINUE_MOST)

  const rest: LibraryGroup[] = [
    { id: 'earlier', title: 'Started Earlier', lessons: begun.filter(lesson => !going.includes(lesson)) },
    { id: 'not-started', title: 'Not Started', lessons: unopened.filter(lesson => !justMade.includes(lesson) && !recent.includes(lesson)) },
    { id: 'finished', title: 'Finished', lessons: on.filter(({ course }) => getCourseState(course) === 'finished') },
  ]
  const last = rest.filter(group => group.lessons.length > 0).at(-1)
  for (const lesson of lessons.filter(({ course }) => course.disabled)) {
    const own = rest[['in-progress', 'not-started', 'finished'].indexOf(getCourseState(lesson.course))]!
    ;(last ?? own).lessons.push(lesson)
  }

  const groups = [
    { id: 'just-made', title: justMade.some(isMade) ? 'Just Made' : 'Just Added', lessons: justMade },
    { id: 'continue', title: 'Continue', lessons: going },
    { id: 'recent', title: recent.some(isMade) ? 'Recently Made' : 'Recently Added', lessons: recent },
    ...rest,
  ].filter(group => group.lessons.length > 0)
  const [only] = groups
  return groups.length === 1 && only!.id !== 'just-made' ? [{ ...only!, title: 'Your Courses' }] : groups
}

export const NEW = 'New'

/** What a row says under the name: where you are in a course, or how new it is. Null when the name is enough. */
export function courseWords(lesson: YourLesson, now: number, section?: string): string | null {
  const { site, course, newLessons } = lesson
  if (course.disabled) return 'Turned Off'
  const state = getCourseState(course)
  if (state === 'finished') {
    const days = course.finishedAt === null ? Infinity : daysAgo(course.finishedAt, now)
    return days < 2 ? `Finished ${dayInWords(course.finishedAt!, now)}` : 'Finished'
  }
  if (state === 'in-progress') {
    if (newLessons > 0) return newLessons === 1 ? '1 New Lesson' : `${newLessons} New Lessons`
    if (course.totalLessons === 0) return 'No Lessons Yet'
    if (course.totalLessons - course.completedLessons === 1) return 'Last Lesson'
    return `Lesson ${getNextLessonForCourse(site).lessonNumber} of ${course.totalLessons}`
  }
  if (section !== 'recent' && isJustMade(lesson, now)) return NEW
  return isRecent(lesson, now) ? `${isMade(lesson) ? 'Made' : 'Added'} ${dayInWords(course.addedAt, now)}` : null
}

/** What the banner says when there is nothing else to say. */
export const lessonCount = (total: number): string => (total === 0 ? 'No Lessons Yet' : `${total} ${total === 1 ? 'Lesson' : 'Lessons'}`)
