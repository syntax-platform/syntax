import { useMemo, useSyncExternalStore } from 'react'
import { LESSON_ACTIVITY_EVENT } from './activityStore'
import { readUnifiedCourseState } from './courseStateStore'
import {
  SITE_COURSES_EVENT,
  readInstalledExtensions,
  readInstalledOrder,
  readLeftLibrary,
} from './deviceStore'
import type { SiteCourse, SiteCourseProgress, SiteCourseSourceSnapshot } from './types'
import {
  readInstalledCourseRecords,
  recordToSiteCourse,
} from './courseSelectors'
import { siteCourseFromDoc } from './fromDoc'
import { SYNTAX_MAKER } from './maker'
import { realCourses } from './realCourses'
import { libraryWaiting } from './libraryGate'
import { subscribeAccount } from '../account'

export * from './types'
export * from './maker'
export * from './activityStore'
export {
  COURSE_STATE_STORAGE_KEY,
  deriveCourseOrigin,
  getCourseCreatedAt,
  getCourseLastPlayedAt,
  getCourseOrigin,
  mergeAccountState,
  readUnifiedCourseState,
  recordCourseViewed,
  recordLessonPlayed,
  selectHomeResumeCourse,
  selectLibraryCoursesByPriority,
  type UnifiedCourseState,
} from './courseStateStore'
export * from './courseSelectors'
export * from './deviceStore'
export * from './stats'
export * from './finishedLessons'
export { coverOfDoc, docFromLegacy, lessonsOfDoc, siteCourseFromDoc } from './fromDoc'
function currentProgress(
  lessons: readonly { id: string }[],
  ids: readonly string[],
  finished: number | null | undefined,
  opened: number | null,
) {
  const current = new Set(lessons.map(lesson => lesson.id))
  const completedLessonIds = ids.filter(id => current.has(id))
  const complete = current.size > 0 && completedLessonIds.length === current.size
  return { completedLessonIds, finishedAt: complete ? finished ?? opened : null }
}

function withSavedProgress(sample: SiteCourse, saved: SiteCourseProgress | undefined): SiteCourse {
  if (!saved) return sample

  const completedLessonIds = Array.from(
    new Set([...sample.progress.completedLessonIds, ...saved.completedLessonIds]),
  )
  const lastOpenedAt = Math.max(sample.progress.lastOpenedAt ?? 0, saved.lastOpenedAt ?? 0) || null
  const lastPlayedAt = Math.max(sample.progress.lastPlayedAt ?? 0, saved.lastPlayedAt ?? 0) || null
  const lastOpenedLessonId = saved.lastOpenedLessonId ?? sample.progress.lastOpenedLessonId
  return {
    ...sample,
    progress: {
      ...currentProgress(sample.lessons, completedLessonIds, saved.finishedAt ?? sample.progress.finishedAt, lastOpenedAt),
      lastOpenedLessonId,
      lastOpenedAt,
      lastPlayedAt,
    },
  }
}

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

const WAITING: SiteCourseSourceSnapshot = { courses: [], available: [], allKnown: [], extensions: [], waiting: true }
let lastSnapshot: { from: unknown[]; value: SiteCourseSourceSnapshot } | null = null

/**
 * Single course source function called by every screen in the new site.
 * It returns only courses and extensions saved on this device, with Syntax's own courses waiting in `available` to be added.
 * The same object comes back until something it is made from changes.
 */
export function getSiteCourses(): SiteCourseSourceSnapshot {
  const extensions = readInstalledExtensions()
  // Until the account says what is in its Library, nothing from this device's copy shows.
  if (libraryWaiting()) return WAITING
  const { progress, activity } = readUnifiedCourseState()
  const left = readLeftLibrary()
  const order = readInstalledOrder()
  // The diary is not in here, but screens that count its days read it when these courses change.
  const from = [extensions, progress, activity, realCourses(), [...left].join('\n'), order.join('\n')]
  if (lastSnapshot && from.every((part, i) => part === lastSnapshot!.from[i])) return lastSnapshot.value

  const coursesById = new Map<string, SiteCourse>()
  for (const record of readInstalledCourseRecords()) {
    if (left.has(record.id)) continue
    coursesById.set(record.id, workedOut(record, progress[record.id], () => recordToSiteCourse(record, progress)))
  }
  const rank = new Map(order.map((id, at) => [id, at]))
  const place = (course: SiteCourse) => rank.get(course.id) ?? Infinity
  const courses = [...coursesById.values()].sort((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b)))

  // Syntax's own courses are there for everyone to find and add.
  const available = officialCourses()
    .filter(course => !coursesById.has(course.id))
    .map(course => workedOut(course, progress[course.id], () => withSavedProgress(course, progress[course.id])))

  const value = { courses, available, allKnown: [...courses, ...available], extensions, waiting: false }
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
const CHANGES = [SITE_COURSES_EVENT, LESSON_ACTIVITY_EVENT, 'storage', 'online', 'offline']
const watchers = new Set<() => void>()
let current: SiteCourseSourceSnapshot | null = null
let offAccount = () => {}

function look(): void {
  const next = getSiteCourses()
  if (next === current) return
  current = next
  for (const watcher of [...watchers]) watcher()
}

function watch(watcher: () => void): () => void {
  if (watchers.size === 0) {
    current = getSiteCourses()
    for (const name of CHANGES) window.addEventListener(name, look)
    // Signing in or out, or sign-in failing to load, changes whether the Library waits.
    offAccount = subscribeAccount(look)
  }
  watchers.add(watcher)
  return () => {
    watchers.delete(watcher)
    if (watchers.size > 0) return
    for (const name of CHANGES) window.removeEventListener(name, look)
    offAccount()
    current = null
  }
}

const snapshotNow = () => current ?? getSiteCourses()

export function useSiteCourses(): SiteCourseSourceSnapshot & { refresh: () => void } {
  const snapshot = useSyncExternalStore(watch, snapshotNow, snapshotNow)
  return useMemo(() => ({ ...snapshot, refresh: look }), [snapshot])
}
