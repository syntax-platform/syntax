import { Component, startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { PageDoc } from '@syntax-platform/course'
import { logWarn } from '../core/log'
import { drawAhead, whenIdle } from '../core/whenIdle'
import { tellLesson, type SiteCourse } from '../courses'
import { readLessonDraftFromState } from '../courses/courseStateStore'
import { pageFiles } from '../frame/routePreload'
import { useLessonWanted } from '../shell/lessonAhead'
import { useLessonDoorRun } from '../shell/lessonDoor'
import { STAYS_LAID_OUT } from '../ui/ready'

export interface Place {
  key: string
  page: ReactNode
  /** What a lesson is made from. */
  course?: SiteCourse | null
  lessonId?: string | null
}

/** These start a language or a planet, which only a lesson somebody opened may ask of a phone. */
const STARTS_MUCH = new Set(['workspace', 'drive-rover'])

/** What a lesson reads once, when it is made. */
interface Begun {
  pages: readonly PageDoc[]
  more: boolean
  saved: string | undefined
}

function begunFrom({ course, lessonId }: Place): Begun | null {
  const at = course?.lessons.findIndex(item => item.id === lessonId) ?? -1
  if (!course || at < 0) return null
  return { pages: course.lessons[at]!.pages ?? [], more: at + 1 < course.lessons.length, saved: JSON.stringify(readLessonDraftFromState(course.id, lessonId!)) }
}

const alike = (a: Begun | null, b: Begun | null) =>
  a !== null && b !== null && a.more === b.more && a.saved === b.saved && a.pages.length === b.pages.length &&
  a.pages.every((page, i) => page === b.pages[i] || JSON.stringify(page) === JSON.stringify(b.pages[i]))

interface Lesson {
  id: number
  path: string
  begun: Begun | null
  /** The door it was opened by, 0 when it had none, or null while nobody has opened it. */
  run: number | null
}

let lessons = 0
const made = (path: string, place: Place, run: number | null): Lesson => ({ id: ++lessons, path, begun: begunFrom(place), run })

export function afterPictures(count: number, then: () => void): () => void {
  let asked = requestAnimationFrame(function next() {
    if (--count > 0) asked = requestAnimationFrame(next)
    else then()
  })
  return () => cancelAnimationFrame(asked)
}

/** A lesson nobody has opened that cannot be drawn is let go, and says what is wrong once it is opened. */
export class Unopened extends Component<{ id: number; path: string; opened: boolean; onBroken: (id: number, path: string) => void; children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }
  static getDerivedStateFromError = (error: Error) => ({ error })
  componentDidCatch(error: Error) {
    if (this.props.opened) return
    logWarn('lesson', 'lesson.ahead_failed', 'A lesson could not be made before it was opened.', { error: error.message })
    this.props.onBroken(this.props.id, this.props.path)
  }
  render() {
    if (this.state.error && this.props.opened) throw this.state.error
    return this.state.error ? null : this.props.children
  }
}

export interface LessonBehind extends Place {
  id: number
  path: string
  /** The colour is growing over the window, and it is the next thing to be seen. */
  coming: boolean
  on: boolean
  opened: boolean
  onBroken: (id: number, path: string) => void
}

/**
 * Lessons out of sight. The one the main button leads to is made in quiet moments, so opening it only has to show it. Any
 * other is made behind the colour that grows over the window, a little at a time. A lesson starts from what was saved, so
 * one made before that changed is made again, and once it is left it is taken apart in a quiet moment.
 */
export function useLessonsBehind(pageKey: string, showing: boolean, draw: (path: string, search: string, opened: boolean) => Place): LessonBehind[] {
  const run = useLessonDoorRun()
  const [asked, home] = [useLessonWanted('page'), useLessonWanted('home')]
  /** A page that runs out of sight under Home asks as well, and nobody is on it. */
  const page = showing ? asked : null
  /** Home's own is made while Home is looked at, and then kept under every other page, so coming back makes nothing again. */
  const wanted = page ?? home
  const makes = page ?? (showing ? null : home)
  const [held, setHeld] = useState<readonly Lesson[]>([])
  const [broken, setBroken] = useState<string | null>(null)
  const latest = useRef({ draw, held })
  latest.current = { draw, held }

  /** The lesson at `path` as one that is opened now: the one that stands ready, unless something changed since. */
  const openedBy = (id: number, path: string, before: readonly Lesson[]) => {
    const place = latest.current.draw(path, '', true)
    const ready = before.find(lesson => lesson.run === null && lesson.path === path && alike(lesson.begun, begunFrom(place)))
    return [...before.filter(lesson => lesson.run !== null), ready ? { ...ready, run: id } : made(path, place, id)]
  }

  useEffect(() => {
    if (run?.way !== 'in' || !STAYS_LAID_OUT) return
    // The colour is on its way first. Then the lesson is drawn once, with its course as this press left it.
    return afterPictures(3, () => {
      tellLesson()
      const next = openedBy(run.id, run.path, latest.current.held)
      startTransition(() => setHeld(next))
    })
  }, [run])

  const ahead = held.find(lesson => lesson.run === null)
  /** A course leads to its lesson, and Home to many places. */
  const turn = page ? 'ahead' : 'tried'
  const wants = run === null && makes !== null && makes !== ahead?.path && makes !== broken ? makes : null
  useEffect(() => {
    if (!wants) return
    let left = false
    let idle = () => {}
    const make = () => void Promise.all([import('../course/readAhead'), pageFiles(wants)]).then(([{ readAhead }]) => {
      const place = left ? null : latest.current.draw(wants, '', true)
      const lesson = place && made(wants, place, null)
      if (!lesson?.begun || lesson.begun.pages.some(page => STARTS_MUCH.has(page.kind))) return
      const { pages } = lesson.begun
      const next = (at: number) => {
        const page = pages[at]
        idle = page
          ? whenIdle(() => void readAhead(page).then(() => { if (!left) next(at + 1) }), turn)
          : drawAhead(() => setHeld(now => [...now.filter(other => other.run !== null), lesson]), () => setHeld(now => now.filter(other => other !== lesson)), turn)
      }
      next(0)
    }, () => { /* offline: it is made when it is opened */ })
    idle = whenIdle(make, turn)
    return () => {
      left = true
      idle()
    }
  }, [wants, turn])

  const places = held.map(lesson => ({ lesson, place: draw(lesson.path, '', true) }))
  // One that was opened before it could be made out of sight is on the page itself, and stays there.
  const inPlace = useRef<string | null>(null)
  const shown = showing && inPlace.current !== pageKey ? places.filter(({ lesson, place }) => lesson.run !== null && place.key === pageKey).at(-1)?.lesson : undefined
  // Opened by its address, or with less motion, it comes in by no door.
  if (ahead && !shown && showing && inPlace.current !== pageKey && places.some(({ lesson, place }) => lesson === ahead && place.key === pageKey)) {
    const next = openedBy(0, ahead.path, held)
    setHeld(next.some(({ id }) => id === ahead.id) ? next : held.filter(lesson => lesson !== ahead))
  }

  useLayoutEffect(() => { inPlace.current = showing && !shown ? pageKey : null }, [showing, shown, pageKey])

  const over = run === null && held.some(lesson => (lesson.run === null ? lesson.path !== wanted : lesson !== shown))
  useEffect(() => (over ? whenIdle(() => startTransition(() => setHeld(now => now.filter(lesson => (lesson.run === null ? lesson.path === wanted : lesson.id === shown?.id))))) : undefined), [over, wanted, shown?.id])

  const drop = useCallback((id: number, path: string) => {
    setBroken(path)
    setHeld(now => now.filter(lesson => lesson.id !== id))
  }, [])
  return places.map(({ lesson, place }) => ({
    ...place,
    id: lesson.id,
    path: lesson.path,
    coming: run !== null && run.id === lesson.run,
    on: lesson === shown,
    opened: lesson.run !== null,
    onBroken: drop,
  }))
}
