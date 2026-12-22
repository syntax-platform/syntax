import { useCallback, useRef, useSyncExternalStore } from 'react'
import { logInfo } from '../core/log'
import type { SiteCourse } from '../courses'

/**
 * The way into a lesson and out of it. The colour of the course you pressed opens from where you pressed it until it fills
 * the window, the address changes underneath, and the colour leaves once the lesson is drawn, so no half-built page is
 * ever seen. Leaving, it closes back into the course it came from. Everything that opens or leaves a lesson goes through
 * `useLessonDoor`; LessonCover draws what is asked for here.
 */
export interface LessonDoorRun {
  id: number
  way: 'in' | 'out'
  course: SiteCourse
  lessonId: string
  path: string
  /** What was pressed, in the window. */
  from: DOMRect | null
  navigate: (path: string) => void
}

let run: LessonDoorRun | null = null
let runs = 0
const watchers = new Set<() => void>()
const arrivals = new Set<() => void>()

function show(next: LessonDoorRun | null) {
  run = next
  for (const watch of watchers) watch()
}

export function useLessonDoorRun(): LessonDoorRun | null {
  return useSyncExternalStore(
    watch => {
      watchers.add(watch)
      return () => watchers.delete(watch)
    },
    () => run,
    () => null,
  )
}

export function endLessonDoorRun(id: number): void {
  if (run?.id === id) show(null)
}

/** The lesson, or what stands in its place, is on the page (CourseRemakePage). */
export function lessonArrived(): void {
  for (const arrive of [...arrivals]) arrive()
}

/** Settles when the next lesson arrives, or after `limit` ms, so a lesson that fails to load is never kept covered. */
export function nextLessonArrival(limit: number): Promise<void> {
  return new Promise(resolve => {
    const done = () => {
      arrivals.delete(done)
      window.clearTimeout(timer)
      resolve()
    }
    const timer = window.setTimeout(done, limit)
    arrivals.add(done)
  })
}

export function lessonOfPath(path: string): { courseId: string; lessonId: string } | null {
  const match = /^\/course\/([^/?]+)\/lesson\/([^/?]+)/.exec(path)
  return match ? { courseId: decodeURIComponent(match[1]!), lessonId: decodeURIComponent(match[2]!) } : null
}

/** A course as it stands on the page: open, as a row, as Home's lead or as a cover. The first one in sight. */
export function placeOfCourse(courseId: string): DOMRect | null {
  const id = CSS.escape(courseId)
  const all = document.querySelectorAll<HTMLElement>(`.sx-crow[data-row="${id}"][data-open]:not(.sx-library[data-beside] *), .sx-open[data-course-id="${id}"], .sx-home-lead[data-course-id="${id}"], .sx-lesson-tile[data-course-id="${id}"], .sx-crow[data-row="${id}"]`)
  for (const el of all) {
    if (el.closest('[inert]')) continue
    const box = el.getBoundingClientRect()
    if (box.width > 0 && box.bottom > 0 && box.top < window.innerHeight) return box
  }
  return null
}

const wantsLessMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** Navigation that goes through the lesson's door whenever a lesson is opened or left, and by `travel` everywhere else. */
export function useLessonDoor(navigate: (path: string) => void, path: string, courses: readonly SiteCourse[], travel = navigate) {
  const latest = useRef({ navigate, path, courses, travel })
  latest.current = { navigate, path, courses, travel }
  return useCallback((to: string) => {
    const { navigate, path, courses, travel } = latest.current
    const opening = lessonOfPath(to)
    const about = opening ?? lessonOfPath(path)
    if (!about) return travel(to)
    const course = courses.find(item => item.id === about.courseId)
    const lesson = opening && course?.lessons.find(item => item.id === opening.lessonId)
    if (!course || (opening && !lesson) || wantsLessMotion()) return navigate(to)
    // One press at a time: a second one while the door is moving is the same press.
    if (run?.path === to) return
    logInfo('navigation', 'navigation.lesson_door', opening ? 'Opening a lesson.' : 'Leaving a lesson.', { ...about, to })
    show({ id: ++runs, way: opening ? 'in' : 'out', course, lessonId: about.lessonId, path: to, from: opening ? placeOfCourse(about.courseId) : null, navigate })
  }, [])
}
