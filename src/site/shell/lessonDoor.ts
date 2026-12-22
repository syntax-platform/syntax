import { useCallback, useRef, useSyncExternalStore } from 'react'
import { logInfo } from '../core/log'
import type { SiteCourse } from '../courses'

/**
 * The way into a lesson and out of it in the full-screen Syntax. The course's own colour covers the screen, the address
 * changes underneath, and the cover leaves only once the lesson is drawn, so no half-built page is ever seen. Everything
 * that opens or leaves a lesson goes through `useLessonDoor`; LessonCover draws what is asked for here.
 */
export interface LessonDoorRun {
  id: number
  way: 'in' | 'out'
  course: SiteCourse
  lessonId: string
  path: string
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

const wantsLessMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** Navigation that goes through the lesson's door whenever a lesson is opened or left, and by `travel` everywhere else. */
export function useLessonDoor(on: boolean, navigate: (path: string) => void, path: string, courses: readonly SiteCourse[], travel = navigate) {
  const latest = useRef({ on, navigate, path, courses, travel })
  latest.current = { on, navigate, path, courses, travel }
  return useCallback((to: string) => {
    const { on, navigate, path, courses, travel } = latest.current
    const opening = lessonOfPath(to)
    const about = opening ?? lessonOfPath(path)
    if (!about) return travel(to)
    const course = about && courses.find(item => item.id === about.courseId)
    const lesson = opening && course?.lessons.find(item => item.id === opening.lessonId)
    if (!on || !course || (opening && !lesson) || wantsLessMotion()) return navigate(to)
    // One press at a time: a second one while the door is moving is the same press.
    if (run?.path === to) return
    logInfo('navigation', 'navigation.lesson_door', opening ? 'Opening a lesson.' : 'Leaving a lesson.', { ...about, to })
    show({ id: ++runs, way: opening ? 'in' : 'out', course, lessonId: about.lessonId, path: to, navigate })
  }, [])
}
