import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'
import { logInfo } from '../core/log'
import { prefersReducedMotion } from '../core/theme/reducedMotion'
import { tellPagesLater, tellPagesNow, type SiteCourse } from '../courses'
import { pageDrawn, pageFiles } from '../frame/routePreload'
import { PAGE_WAIT_MS, setPageWaitImmediate } from '../ui/loading'
import { onceHistoryIsStill } from '../ui/sheet/pileHost'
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

/** A page nobody has opened yet is drawn out of sight before it moves in, but no page comes later than this for that. */
const DRAW_WAIT_MS = 100

/** Longer than a door takes to cover the window, on any phone. */
const DOOR_MS = 5000

let run: LessonDoorRun | null = null
let runs = 0
let goingEl: HTMLElement | null = null
let pendingPress = 0
const watchers = new Set<() => void>()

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
  if (run?.id !== id) return
  setRun(null)
  tellPagesNow()
}

function lessonOfPath(path: string): { courseId: string; lessonId: string } | null {
  const match = /^\/course\/([^/?]+)\/lesson\/([^/?]+)/.exec(path)
  return match ? { courseId: decodeURIComponent(match[1]!), lessonId: decodeURIComponent(match[2]!) } : null
}

/** A course as it stands on the page, the largest first, so that the colour opens from the ground it already has there. */
export function placeOfCourse(courseId: string): DOMRect | null {
  const id = CSS.escape(courseId)
  for (const looks of [`.sx-crow[data-row="${id}"][data-open]:not(.sx-library[data-beside] *)`, `.sx-open[data-course-id="${id}"]`, `.sx-lead-course[data-course-id="${id}"]`, `.sx-home-lead[data-course-id="${id}"]`, `.sx-lesson-tile[data-course-id="${id}"]`, `.sx-crow[data-row="${id}"]`]) {
    for (const el of document.querySelectorAll<HTMLElement>(looks)) {
      if (el.closest('[inert], .sx-home[data-state="away"]')) continue
      const box = el.getBoundingClientRect()
      if (box.width > 0 && box.bottom > 0 && box.top < window.innerHeight) return box
    }
  }
  return null
}

function waitAndGo(from: string, to: string, leave: () => void, withIndicator: boolean): void {
  clearGoing()
  const press = ++pendingPress
  const files = lessonOfPath(to) ? null : pageFiles(to)
  // The way in and out of a lesson covers the window, so nothing under it is seen to stand still.
  const draws = () => (lessonOfPath(to) || lessonOfPath(from) ? null : pageDrawn(to))
  const drawn = files ? null : draws()
  if (!files && !drawn) {
    setPageWaitImmediate(false)
    leave()
    return
  }

  if (withIndicator) {
    goingEl = captureGoing()
    goingEl?.setAttribute('data-going', '')
  }

  let fileReady = !files
  let proceeded = false
  const proceed = (timedOut: boolean) => {
    if (proceeded || press !== pendingPress) return
    proceeded = true
    window.clearTimeout(timer)
    clearGoing()
    setPageWaitImmediate(timedOut && !fileReady)
    onceHistoryIsStill(leave)
  }

  let timer = window.setTimeout(() => proceed(true), drawn ? DRAW_WAIT_MS : PAGE_WAIT_MS)
  const filesIn = () => {
    if (proceeded || press !== pendingPress) return
    fileReady = true
    window.clearTimeout(timer)
    timer = window.setTimeout(() => proceed(false), DRAW_WAIT_MS)
    void Promise.resolve(drawn ?? draws()).then(() => proceed(false))
  }
  void Promise.resolve(files).then(filesIn, filesIn)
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
    // In this order both are one drawing, and the page that is left hears of it out of sight.
    const showNow = () => {
      show()
      tellPagesNow()
    }
    const course = courses.find(item => item.id === about.courseId)
    const lesson = opening && course?.lessons.find(item => item.id === opening.lessonId)
    if (!course || (opening && !lesson) || prefersReducedMotion()) return showNow()
    // Preload the lesson page chunk right away so it downloads behind the growing cover.
    if (opening) void pageFiles(to)
    if (opening) tellPagesLater(DOOR_MS)
    logInfo('navigation', 'navigation.lesson_door', opening ? 'Opening a lesson.' : 'Leaving a lesson.', { ...about, to })
    setRun({ id: ++runs, way: opening ? 'in' : 'out', course, lessonId: about.lessonId, path: to, from: opening ? placeOfCourse(about.courseId) : null, show: showNow })
  }, [])

  // Popstate / browser Back & Forward also wait cleanly for cold lazy chunks instead of sliding in blank sheets.
  const move = useCallback<Mover>((to, show, back) => {
    waitAndGo(latest.current.path, to, () => performMove(to, show, back), false)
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
    // The lesson already on screen never arrives again, so its cover would wait for nothing.
    if (!run && to === latest.current.path && lessonOfPath(to)) return
    if (options?.quiet) return latest.current.navigate(to, options)
    waitAndGo(latest.current.path, to, () => performMove(to, () => latest.current.navigate(to, options), false), true)
  }, [performMove])
}
