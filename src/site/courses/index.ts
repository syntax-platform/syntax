import { createContext, createElement, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { whenIdle } from '../core/whenIdle'
import { askAccountAgain, deviceCopyOf, isAccountAsked, type Arrival } from '../core/sync/syncState'
import { SITE_COURSES_EVENT, readUnifiedCourseState } from './courseStateStore'
import { progressIn, readInstalledOrder, readLeftLibrary, readSavedCourses, savedToSiteCourse } from './saved'
import type { SiteCourse, SiteCourseProgress, SiteCourseSourceSnapshot } from './types'
import { siteCourseFromDoc } from './fromDoc'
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

const NOTHING: SiteCourseSourceSnapshot = { courses: [], available: [], allKnown: [], saved: [], state: 'coming' }
const FAILED: SiteCourseSourceSnapshot = { ...NOTHING, state: 'failed' }
let nobodys: SiteCourseSourceSnapshot | null = null
let lastSnapshot: { from: unknown[]; value: SiteCourseSourceSnapshot } | null = null

/** Whether this device may be read for whoever is signed in, and what to say when it may not. */
function whose(): { state: Arrival; read: boolean } {
  const account = getSiteAccount()
  // A copy of Syntax with no sign-in has no accounts, so what is on the device is there.
  if (!isClerkActiveHere() && !isAccountAsked(account?.uid)) return { state: 'here', read: true }
  // Signed out there is only what Syntax offers everyone.
  if (!account) return { state: 'here', read: false }
  const { state, theirs } = deviceCopyOf(account.uid)
  const unreachable = navigator.onLine === false || getSessionStatus() === 'unavailable'
  const said = state === 'coming' && unreachable ? 'failed' : state
  return { state: said, read: theirs && said !== 'coming' }
}

/**
 * Everything this person has: their courses with their progress, and Syntax's own courses still to add. It is read from
 * this device, at once, and the account brings it up to date behind it (core/sync/accountSync.ts). `state` says whether it
 * is here, still coming (only on a device that has never held this account) or could not be had. The same object comes
 * back until something it is made from changes.
 */
export function getSiteCourses(): SiteCourseSourceSnapshot {
  const { state, read } = whose()
  if (state !== 'here' && !read) return state === 'coming' ? NOTHING : FAILED
  if (!read) {
    if (nobodys?.available.length !== realCourses().size) nobodys = { ...NOTHING, available: officialCourses(), allKnown: officialCourses(), state: 'here' }
    return nobodys!
  }
  const saved = readSavedCourses()
  const { progress, activity } = readUnifiedCourseState()
  const left = readLeftLibrary()
  const order = readInstalledOrder()
  // The diary is not in here, but screens that count its days read it when these courses change.
  const from = [saved, progress, activity, realCourses(), [...left].join('\n'), order.join('\n'), state]
  if (lastSnapshot && from.every((part, i) => part === lastSnapshot!.from[i])) return lastSnapshot.value

  const coursesById = new Map<string, SiteCourse>()
  for (const record of saved) {
    if (left.has(record.id)) continue
    coursesById.set(record.id, workedOut(record, progress[record.id], () => savedToSiteCourse(record, progress)))
  }
  const rank = new Map(order.map((id, at) => [id, at]))
  const place = (course: SiteCourse) => rank.get(course.id) ?? Infinity
  const courses = [...coursesById.values()].sort((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b)))

  // Syntax's own courses are there for everyone to find and add.
  const available = officialCourses()
    .filter(course => !coursesById.has(course.id))
    .map(course => workedOut(course, progress[course.id], () => ({ ...course, progress: progressIn(course.lessons, progress[course.id]) })))

  // What this device has of an account that did not answer is still theirs, and here.
  const value = { courses, available, allKnown: [...courses, ...available], saved, state: courses.length > 0 ? 'here' : state } satisfies SiteCourseSourceSnapshot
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

/** Who is told of a change. The lesson hears of it first, and the pages it covers when nobody is waiting. */
interface Told {
  current: SiteCourseSourceSnapshot | null
  watchers: Set<() => void>
  waits: boolean
}
const lesson: Told = { current: null, watchers: new Set(), waits: false }
const pages: Told = { current: null, watchers: new Set(), waits: false }
let offAccount = () => {}
let longest: number | undefined
/** Pages under a lesson hear of what was done in it once its own movements are over. */
const UNDER_MS = 1500
let covered = 0
let under: (() => void) | null = null

function tell(told: Told): void {
  const next = getSiteCourses()
  if (told.waits || told.current === next) return
  told.current = next
  for (const watcher of [...told.watchers]) watcher()
}

function look(): void {
  tell(lesson)
  if (!covered) return tell(pages)
  if (under) return
  let idle = () => {}
  const timer = window.setTimeout(() => {
    idle = whenIdle(() => {
      under = null
      tell(pages)
    }, 'first')
  }, UNDER_MS)
  under = () => {
    window.clearTimeout(timer)
    idle()
    under = null
  }
}

/** While a lesson is on screen: the pages under it are drawn again in the first quiet moment, or whoever leaves soon would wait for it. Never in the press that changed them, nor in the one that opens the lesson. */
export function coverPages(): () => void {
  covered += 1
  if (pages.waits) {
    window.clearTimeout(longest)
    lesson.waits = pages.waits = false
    look()
  }
  return () => {
    covered -= 1
    if (covered || !under) return
    under()
    look()
  }
}

/**
 * A lesson that is pressed notes at once that it was opened, and may add its course. Nothing hears of it yet: the press
 * would first draw every page again. The lesson hears of it when it is about to be drawn (tellLesson), and the pages once
 * it is over them and all is quiet (coverPages), or after `ms` when no lesson came.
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

/** The way into a lesson is over, or no lesson came. Pages that are covered by one still wait for their quiet moment. */
export function tellPagesWaiting(): void {
  if (pages.waits) tellPagesNow()
}

export function tellPagesNow(): void {
  if (!pages.waits && !under) return
  window.clearTimeout(longest)
  under?.()
  lesson.waits = pages.waits = false
  tell(lesson)
  tell(pages)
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

const again = () => {
  look()
  askAccountAgain()
}

/** `refresh` asks once more for what did not come. */
type PageCourses = SiteCourseSourceSnapshot & { refresh: () => void }

const FromAbove = createContext<PageCourses | null>(null)
const watchNothing = () => () => {}
const readNothing = () => NOTHING

export function useSiteCourses(): PageCourses {
  const given = useContext(FromAbove)
  const own = useSyncExternalStore(given ? watchNothing : watchPages, given ? readNothing : readPages, given ? readNothing : readPages)
  return useMemo(() => given ?? { ...own, refresh: again }, [given, own])
}

/**
 * Listens for every page in it. A page that sleeps listens to nothing, and would be drawn again in the press that shows it.
 * What it is handed from above reaches it asleep, and React draws it there, out of sight and a little at a time.
 */
export function CoursesForPages({ children }: { children: ReactNode }) {
  return createElement(FromAbove, { value: useSiteCourses() }, children)
}
