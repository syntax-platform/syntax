import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'
import { logInfo } from '../core/log'
import { prefersReducedMotion } from '../core/theme/reducedMotion'
import type { SiteCourse } from '../courses'
import { pageFiles } from '../frame/routePreload'
import { PAGE_WAIT_MS, setPageWaitImmediate } from '../ui/loading'
import { setMover, type Mover, type NavigateOptions } from './place'
import { travel } from './travel'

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
let goingEl: HTMLElement | null = null
let pendingPress = 0
const watchers = new Set<() => void>()
const arrivals = new Set<() => void>()

function clearGoing(): void {
  if (goingEl) {
    goingEl.removeAttribute('data-going')
    goingEl = null
  }
}

function captureGoing(): HTMLElement | null {
  const target = (typeof window !== 'undefined' && (window.event?.target as Element | null)) || document.activeElement
  const el = target?.closest?.<HTMLElement>('a, button') ?? null
  return el && el.isConnected ? el : null
}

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

/** Resolves when the next lesson arrives or after `limit` ms; returns a cancel function for unmount cleanup. */
export function nextLessonArrival(limit: number): { promise: Promise<void>; cancel: () => void } {
  let cancel = () => {}
  const promise = new Promise<void>(resolve => {
    let settled = false
    const done = () => {
      if (settled) return
      settled = true
      arrivals.delete(done)
      window.clearTimeout(timer)
      resolve()
    }
    const timer = window.setTimeout(done, limit)
    arrivals.add(done)
    cancel = done
  })
  return { promise, cancel }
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

function waitAndGo(to: string, leave: () => void, withIndicator: boolean): void {
  clearGoing()
  const press = ++pendingPress
  const files = lessonOfPath(to) ? null : pageFiles(to)
  if (!files) {
    setPageWaitImmediate(false)
    leave()
    return
  }

  if (withIndicator) {
    goingEl = captureGoing()
    goingEl?.setAttribute('data-going', '')
  }

  let fileReady = false
  let proceeded = false
  const proceed = (timedOut: boolean) => {
    if (proceeded || press !== pendingPress) return
    proceeded = true
    window.clearTimeout(timer)
    clearGoing()
    setPageWaitImmediate(timedOut && !fileReady)
    leave()
  }

  const timer = window.setTimeout(() => proceed(true), PAGE_WAIT_MS)
  void Promise.resolve(files).then(
    () => {
      fileReady = true
      proceed(false)
    },
    () => {
      fileReady = true
      proceed(false)
    },
  )
}

/**
 * The one way from page to page: by the lesson's door whenever a lesson is opened or left, and by `travel` everywhere
 * else. The browser's own Back and Forward come through here too.
 */
export function useGo(navigate: (path: string, options?: NavigateOptions) => void, path: string, courses: readonly SiteCourse[]) {
  const latest = useRef({ navigate, path, courses })
  latest.current = { navigate, path, courses }

  const performMove = useCallback((to: string, show: () => void, back: boolean) => {
    const { path, courses } = latest.current
    const opening = lessonOfPath(to)
    const about = opening ?? lessonOfPath(path)
    // A door that is still moving is overtaken by whatever is pressed next.
    if (run) endLessonDoorRun(run.id)
    if (!about) return travel(path)(to, show, back)
    const course = courses.find(item => item.id === about.courseId)
    const lesson = opening && course?.lessons.find(item => item.id === opening.lessonId)
    if (!course || (opening && !lesson) || prefersReducedMotion()) return show()
    // Preload the lesson page chunk right away so it downloads behind the growing cover.
    if (opening) void pageFiles(to)
    logInfo('navigation', 'navigation.lesson_door', opening ? 'Opening a lesson.' : 'Leaving a lesson.', { ...about, to })
    setRun({ id: ++runs, way: opening ? 'in' : 'out', course, lessonId: about.lessonId, path: to, from: opening ? placeOfCourse(about.courseId) : null, show })
  }, [])

  // Popstate / browser Back & Forward also wait cleanly for cold lazy chunks instead of sliding in blank sheets.
  const move = useCallback<Mover>((to, show, back) => {
    waitAndGo(to, () => performMove(to, show, back), false)
  }, [performMove])

  useEffect(() => {
    setMover(move)
    return () => {
      clearGoing()
      pendingPress += 1
      setMover(null)
    }
  }, [move])

  return useCallback((to: string, options?: NavigateOptions) => {
    // One press at a time: a second one while the door is moving is the same press.
    if (run?.path === to) return
    if (options?.quiet) return latest.current.navigate(to, options)
    waitAndGo(to, () => performMove(to, () => latest.current.navigate(to, options), false), true)
  }, [performMove])
}
