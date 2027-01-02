import { useMemo, useSyncExternalStore } from 'react'
import { accountSaid, askAccountAgain, deviceCopyOf, isAccountAsked, type Arrival } from '../core/sync/syncState'
import { SITE_COURSES_EVENT, readUnifiedCourseState } from './courseStateStore'
import { progressIn, readInstalledOrder, readLeftLibrary, readSavedCourses, savedToSiteCourse } from './saved'
import type { SiteCourse, SiteCourseProgress, SiteCourseSourceSnapshot } from './types'
import { siteCourseFromDoc, withOwnIcons } from './fromDoc'
import { SYNTAX_MAKER } from './maker'
import { realCourses } from './realCourses'
import { getSessionStatus, getSiteAccount, isClerkActiveHere, subscribeAccount } from '../account'

export * from './types'
export * from './maker'
export * from './courseStateStore'
export * from './days'
export * from './finishedLessons'
export * from './saved'
export * from './stats'
export { siteCourseFromDoc } from './fromDoc'

let official: { from: ReturnType<typeof realCourses>; courses: SiteCourse[] } | null = null

/** Syntax's own courses, from the course files, as nobody has started them. */
export function officialCourses(): SiteCourse[] {
  const from = realCourses()
  if (official?.from !== from) {
    official = {
      from,
      courses: [...from.values()].map(doc => siteCourseFromDoc(doc, { isSample: true, origin: 'builtin', maker: SYNTAX_MAKER })),
    }
  }
  return [...official.courses]
}

/**
 * The course worked out from one source (a saved record, or one of Syntax's own) and its progress. The same course
 * object comes back until one of the two changes, so finishing a lesson draws that course again and no other.
 */
const worked = new WeakMap<object, { saved: string; course: SiteCourse }>()
function workedOut(source: object, progress: SiteCourseProgress | undefined, make: () => SiteCourse): SiteCourse {
  const saved = JSON.stringify(progress) ?? ''
  const last = worked.get(source)
  if (last?.saved === saved) return last.course
  const course = make()
  worked.set(source, { saved, course })
  return course
}

const NOTHING: SiteCourseSourceSnapshot = { courses: [], available: [], allKnown: [], saved: [], state: 'coming', others: 'coming' }
const FAILED: SiteCourseSourceSnapshot = { ...NOTHING, state: 'failed', others: 'failed' }
let nobodys: SiteCourseSourceSnapshot | null = null
let lastSnapshot: { from: unknown[]; value: SiteCourseSourceSnapshot } | null = null

/** Whether this device may be read for whoever is signed in, and what to say when it may not. */
function whose(): { state: Arrival; read: boolean; others: Arrival } {
  const account = getSiteAccount()
  // A copy of Syntax with no sign-in has no accounts, so what is on the device is there.
  if (!isClerkActiveHere() && !isAccountAsked(account?.uid)) return { state: 'here', read: true, others: 'here' }
  // Signed out there is only what Syntax offers everyone.
  if (!account) return { state: 'here', read: false, others: 'here' }
  const { state, theirs } = deviceCopyOf(account.uid)
  const unreachable = navigator.onLine === false || getSessionStatus() === 'unavailable'
  const known = (said: Arrival) => (said === 'coming' && unreachable ? 'failed' : said), said = known(state)
  return { state: said, read: theirs && said !== 'coming', others: known(accountSaid(account.uid)) }
}

/**
 * Everything this person has: their courses with their progress, and Syntax's own courses still to add. It is read from
 * this device, at once, and the account brings it up to date behind it (core/sync/accountSync.ts). `state` says whether it
 * is here, still coming (only on a device that has never held this account) or could not be had. The same object comes
 * back until something it is made from changes.
 */
export function getSiteCourses(): SiteCourseSourceSnapshot {
  const { state, read, others } = whose()
  if (state !== 'here' && !read) return state === 'coming' ? NOTHING : FAILED
  if (!read) {
    if (nobodys?.available.length !== realCourses().size) nobodys = { ...NOTHING, available: officialCourses(), allKnown: officialCourses(), state: 'here', others: 'here' }
    return nobodys!
  }
  const saved = readSavedCourses()
  const { progress, activity } = readUnifiedCourseState()
  const left = readLeftLibrary()
  const order = readInstalledOrder()
  // The diary is not in here, but screens that count its days read it when these courses change.
  const from = [saved, progress, activity, realCourses(), [...left].join('\n'), order.join('\n'), state, others]
  if (lastSnapshot && from.every((part, i) => part === lastSnapshot!.from[i])) return lastSnapshot.value

  const coursesById = new Map<string, SiteCourse>()
  for (const record of saved) {
    if (left.has(record.id)) continue
    coursesById.set(record.id, workedOut(record, progress[record.id], () => savedToSiteCourse(record, progress)))
  }
  const rank = new Map(order.map((id, at) => [id, at]))
  const place = (course: SiteCourse) => rank.get(course.id) ?? Infinity
  const courses = withOwnIcons([...coursesById.values()].sort((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b))))

  // Syntax's own courses are there for everyone to find and add.
  const available = officialCourses()
    .filter(course => !coursesById.has(course.id))
    .map(course => workedOut(course, progress[course.id], () => ({ ...course, progress: progressIn(course.lessons, progress[course.id]) })))

  // What this device has of an account that did not answer is still theirs, and here.
  const value = { courses, available, allKnown: [...courses, ...available], saved, state: courses.length > 0 ? 'here' : state, others } satisfies SiteCourseSourceSnapshot
  lastSnapshot = { from, value }
  return value
}

export function getNextLessonForCourse(course: SiteCourse): {
  lessonId: string
  lessonTitle: string
  lessonNumber: number
} {
  const completed = new Set(course.progress.completedLessonIds)
  for (let i = 0; i < course.lessons.length; i += 1) {
    const lesson = course.lessons[i]!
    if (!completed.has(lesson.id)) {
      return {
        lessonId: lesson.id,
        lessonTitle: lesson.name,
        lessonNumber: i + 1,
      }
    }
  }
  const first = course.lessons[0]
  return {
    lessonId: first?.id ?? 'lesson-1',
    lessonTitle: first?.name ?? course.name,
    lessonNumber: 1,
  }
}

// Every screen reads one snapshot. It is worked out again once for each change, not once for each screen that shows it.
const CHANGES = [SITE_COURSES_EVENT, 'storage', 'online', 'offline']

/** Who is told of a change. The two only part while a lesson opens: it has to know its course before the pages it covers do. */
interface Told {
  current: SiteCourseSourceSnapshot | null
  watchers: Set<() => void>
  waits: boolean
}
const lesson: Told = { current: null, watchers: new Set(), waits: false }
const pages: Told = { current: null, watchers: new Set(), waits: false }
let offAccount = () => {}
let longest: number | undefined

function look(): void {
  const next = getSiteCourses()
  for (const told of [lesson, pages]) {
    if (told.waits || told.current === next) continue
    told.current = next
    for (const watcher of [...told.watchers]) watcher()
  }
}

/**
 * A lesson that is pressed notes at once that it was opened, and may add its course. Nothing hears of it yet: the press
 * would first draw every page again. The lesson hears of it when it is about to be drawn (tellLesson), and the pages once
 * they are covered (tellPagesNow), or after `ms` when no lesson came.
 */
export function tellPagesLater(ms = 200): void {
  if (!pages.waits) lesson.waits = pages.waits = true
  window.clearTimeout(longest)
  longest = window.setTimeout(tellPagesNow, ms)
}

export function tellLesson(): void {
  if (!lesson.waits) return
  lesson.waits = false
  look()
}

export function tellPagesNow(): void {
  if (!pages.waits) return
  window.clearTimeout(longest)
  lesson.waits = pages.waits = false
  look()
}

const watching = () => lesson.watchers.size + pages.watchers.size

const watchAs = (told: Told) => (watcher: () => void) => {
  if (watching() === 0) {
    lesson.current = pages.current = getSiteCourses()
    for (const name of CHANGES) window.addEventListener(name, look)
    // Signing in or out, or sign-in failing to load, changes whether the Library waits.
    offAccount = subscribeAccount(look)
  }
  told.watchers.add(watcher)
  return () => {
    told.watchers.delete(watcher)
    if (watching() > 0) return
    for (const name of CHANGES) window.removeEventListener(name, look)
    offAccount()
    lesson.current = pages.current = null
  }
}

const readAs = (told: Told) => () => told.current ?? getSiteCourses()
const [watchLesson, readLesson, watchPages, readPages] = [watchAs(lesson), readAs(lesson), watchAs(pages), readAs(pages)]

/** For the app itself, which hands a lesson its course. Every page asks `useSiteCourses`. */
export const useCoursesForLesson = (): SiteCourseSourceSnapshot => useSyncExternalStore(watchLesson, readLesson, readLesson)

export const askForCoursesAgain = () => {
  look()
  askAccountAgain()
}

/** `refresh` asks once more for what did not come. */
export function useSiteCourses(): SiteCourseSourceSnapshot & { refresh: () => void } {
  const snapshot = useSyncExternalStore(watchPages, readPages, readPages)
  return useMemo(() => ({ ...snapshot, refresh: askForCoursesAgain }), [snapshot])
}
