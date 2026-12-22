import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'
import { logInfo } from '../core/log'
import type { SiteCourse } from '../courses'
import { setMover, type Mover, type NavigateOptions } from './place'
import { travel } from './travel'
import { prefersReducedMotion } from '../core/theme/reducedMotion'
import { pageFiles } from '../frame/routePreload'
import { PAGE_WAIT_MS } from '../ui/loading'

/**
 * The way into a lesson and out of it. The colour of the course you pressed opens from where you pressed it until it fills
 * the window, the address changes underneath, and the colour leaves once the lesson is drawn, so no half-built page is
 * ever seen. Leaving, it closes back into the course it came from. Everything that opens or leaves a lesson goes through
 * `useGo`; LessonCover draws what is asked for here.
 */
export interface LessonDoorRun {
  id: number
  way: 'in' | 'out'
  course: SiteCourse
  lessonId: string
  path: string
  /** What was pressed, in the window. */
  from: DOMRect | null
  /** Puts what the address now says on screen. */
  show: () => void
}

let run: LessonDoorRun | null = null
let runs = 0
const watchers = new Set<() => void>()
const arrivals = new Set<() => void>()

function setRun(next: LessonDoorRun | null) {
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
  if (run?.id === id) setRun(null)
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

/**
 * The one way from page to page: by the lesson's door whenever a lesson is opened or left, and by `travel` everywhere
 * else. The browser's own Back and Forward come through here too.
 */
export function useGo(navigate: (path: string, options?: NavigateOptions) => void, path: string, courses: readonly SiteCourse[]) {
  const latest = useRef({ navigate, path, courses })
  latest.current = { navigate, path, courses }
  const presses = useRef(0)
  const move = useCallback<Mover>((to, show, back) => {
    const { path, courses } = latest.current
    const opening = lessonOfPath(to)
    const about = opening ?? lessonOfPath(path)
    // A door that is still moving is overtaken by whatever is pressed next.
    if (run) endLessonDoorRun(run.id)
    if (!about) return travel(path)(to, show, back)
    const course = courses.find(item => item.id === about.courseId)
    const lesson = opening && course?.lessons.find(item => item.id === opening.lessonId)
    if (!course || (opening && !lesson) || prefersReducedMotion()) return show()
    logInfo('navigation', 'navigation.lesson_door', opening ? 'Opening a lesson.' : 'Leaving a lesson.', { ...about, to })
    setRun({ id: ++runs, way: opening ? 'in' : 'out', course, lessonId: about.lessonId, path: to, from: opening ? placeOfCourse(about.courseId) : null, show })
  }, [])
  useEffect(() => {
    setMover(move)
    return () => setMover(null)
  }, [move])
  return useCallback((to: string, options?: NavigateOptions) => {
    // One press at a time: a second one while the door is moving is the same press.
    if (run?.path === to) return
    if (options?.quiet) return latest.current.navigate(to, options)
    const leave = () => move(to, () => latest.current.navigate(to, options), false)
    const files = lessonOfPath(to) ? null : pageFiles(to)
    const press = ++presses.current
    if (!files) return leave()
    // Until the next page is here you stay on this one, and what you pressed says that it was pressed.
    const pressed = (window.event?.target as Element | null)?.closest?.<HTMLElement>('a, button')
    pressed?.setAttribute('data-going', '')
    void Promise.race([files, new Promise(resolve => window.setTimeout(resolve, PAGE_WAIT_MS))]).then(() => {
      pressed?.removeAttribute('data-going')
      if (press === presses.current) leave()
    })
  }, [move])
}
