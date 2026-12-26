import { Activity, startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useShownTheme } from '../core/theme/colorMode'
import { whenIdle } from '../core/whenIdle'
import { tellLesson } from '../courses'
import { drawsPages } from '../frame/routePreload'
import { Behind } from '../shell/behind'
import { useLessonDoorRun } from '../shell/lessonDoor'
import { DrawnAhead, keepLaidOut, startAfresh, STAYS_LAID_OUT } from '../ui/ready'
import './keptPages.css'

/** Pages the bar and the menu lead to. Once opened they stay, so coming back does not build them again. */
const KEEP = new Set(['library', 'community', 'maker', 'profile', 'settings', 'add', 'create', 'whats-new'])

/** Pages with much to measure and draw once they run. They run once out of sight first, so a first visit is like a second. */
const TRIED = new Set(['community', 'profile'])

/** Whether a page nobody has opened yet runs out of sight now: once, from one quiet moment to the next. */
function useTriedOut(wanted: boolean, on: boolean): boolean {
  const [turn, setTurn] = useState<'waits' | 'runs' | 'done'>(wanted ? 'waits' : 'done')
  if (on && turn !== 'done') setTurn('done')
  useEffect(() => {
    if (turn === 'done' || !STAYS_LAID_OUT) return
    return whenIdle(() => startTransition(() => setTurn(turn === 'waits' ? 'runs' : 'done')), 'last')
  }, [turn])
  return turn === 'runs' && !on
}

/** What a page does as it comes in, taken back to its start. */
function comingIn(el: HTMLElement): Animation[] {
  const found = el.getAnimations({ subtree: true }).filter(animation => animation instanceof CSSAnimation && animation.effect?.getComputedTiming().iterations !== Infinity)
  for (const animation of found) animation.cancel()
  return found
}

/**
 * One page, out of sight while another is shown. `Activity` stops everything it runs and also gives it `display: none`,
 * which throws away its styles and layout, and working those out again is most of what a visit costs a phone. That is
 * taken off again here, and keptPages.css keeps the page out of sight, unpainted, with its layout as it was. A page that is
 * `behind` the lesson's cover, or pressed and about to move in, runs out of sight too, so that it has measured itself by
 * the time it is shown.
 * What answers a person asks `useBehind` first.
 */
function KeptPage({ name, on, behind = false, onDrawn, children }: { name: string; on: boolean; behind?: boolean; onDrawn: (name: string, el: HTMLElement) => void; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const [ahead] = useState(!on)
  const theme = useShownTheme()
  const unseen = useTriedOut(ahead && TRIED.has(name), on) || (behind && !on)
  const laidOutIn = useRef<string | null>(null)
  /** Looked for while the page sleeps: to ask for them works out every style on it, which no press should wait for. */
  const entrance = useRef<Animation[] | null>(null)
  useLayoutEffect(() => {
    const el = root.current!
    if (!STAYS_LAID_OUT) return
    if (on) {
      onDrawn(name, el)
      if (laidOutIn.current) {
        el.toggleAttribute('data-again')
        for (const animation of entrance.current ?? comingIn(el)) animation.play()
      }
      entrance.current = null
      laidOutIn.current = null
      return
    }
    const pages = () => [...el.children] as HTMLElement[]
    const show = () => {
      for (const page of pages()) page.style.removeProperty('display')
      if (el.firstChild) onDrawn(name, el)
    }
    if (laidOutIn.current && laidOutIn.current !== theme) {
      entrance.current = null
      startAfresh(pages())
    }
    laidOutIn.current = theme
    show()
    // A page nobody has opened yet is put in here later, when React has the time.
    const added = new MutationObserver(show)
    added.observe(el, { childList: true })
    // What stands ready inside a page is apart from it, and is laid out by itself.
    const parts = () => [...pages(), ...el.querySelectorAll('.sx-ready[data-away] > *')]
    const stop = keepLaidOut(el, parts, 'then', () => { entrance.current = [...(entrance.current ?? []), ...comingIn(el)] })
    return () => {
      added.disconnect()
      stop()
    }
  }, [on, unseen, theme, name, onDrawn])
  return (
    <div ref={root} className="sx-kept-page" data-away={!on || undefined} hidden={!on && !STAYS_LAID_OUT}>
      <DrawnAhead value={ahead}><Behind value={unseen}><Activity mode={on || unseen ? 'visible' : 'hidden'}>{children}</Activity></Behind></DrawnAhead>
    </div>
  )
}

function afterPictures(count: number, then: () => void): () => void {
  let asked = requestAnimationFrame(function next() {
    if (--count > 0) asked = requestAnimationFrame(next)
    else then()
  })
  return () => cancelAnimationFrame(asked)
}

type Place = { key: string; page: ReactNode }

/**
 * The lesson behind the colour that is growing over the window. It is drawn out of sight meanwhile, a little at a time, and
 * once it is left it is taken apart in a quiet moment. Every opening has its own, so a lesson starts from what was saved.
 */
function useLessonBehind(pageKey: string, draw: (path: string) => Place): (Place & { run: number; coming: boolean }) | null {
  const run = useLessonDoorRun()
  const [behind, setBehind] = useState<{ run: number; path: string } | null>(null)
  useEffect(() => {
    if (run?.way !== 'in' || !STAYS_LAID_OUT) return
    // The colour is on its way first. Then the lesson is drawn once, with its course as this press left it.
    return afterPictures(3, () => {
      tellLesson()
      startTransition(() => setBehind({ run: run.id, path: run.path }))
    })
  }, [run])
  const lesson = behind && { run: behind.run, coming: run?.id === behind.run, ...draw(behind.path) }
  const over = lesson !== null && run === null && lesson.key !== pageKey
  useEffect(() => (over ? whenIdle(() => startTransition(() => setBehind(null))) : undefined), [over])
  return lesson
}

/** No page comes later than this for being drawn out of sight first. */
const DRAW_WAIT_MS = 100
/** One that can run out of sight is drawn before anything else, so to wait for it costs next to nothing. This is for when it does not come. */
const RUN_WAIT_MS = 1000

/** A page that is pressed before its turn came is drawn out of sight first, a little at a time, and laid out there. */
function useDrawnFirst(drawAt: (path: string) => Place, isKept: (key: string) => boolean) {
  const [asked, setAsked] = useState<Place | null>(null)
  const drawn = useRef(new Set<string>())
  const waiting = useRef(new Map<string, (el: HTMLElement) => void>())
  const onDrawn = useCallback((name: string, el: HTMLElement) => {
    drawn.current.add(name)
    waiting.current.get(name)?.(el)
    waiting.current.delete(name)
  }, [])
  const latest = useRef({ drawAt, isKept })
  latest.current = { drawAt, isKept }
  useEffect(() => {
    if (!STAYS_LAID_OUT) return
    return drawsPages(path => {
      const place = latest.current.drawAt(path)
      // Which of its two pages Create is, it only knows once it has asked.
      if (!KEEP.has(place.key) || place.key === 'create' || drawn.current.has(place.key)) return null
      const runs = TRIED.has(place.key)
      return new Promise(resolve => {
        // It moves in at once now, or something else was pressed meanwhile and it goes to sleep.
        const go = () => {
          window.clearTimeout(longest)
          resolve()
          window.setTimeout(() => setAsked(now => (now === place ? null : now)))
        }
        const longest = window.setTimeout(go, runs ? RUN_WAIT_MS : DRAW_WAIT_MS)
        waiting.current.set(place.key, el => window.setTimeout(() => {
          for (const page of el.children) void (page as HTMLElement).offsetHeight
          window.setTimeout(go)
        }))
        if (runs) startTransition(() => setAsked(place))
        else if (!latest.current.isKept(place.key)) setAsked(place)
      })
    })
  }, [])
  return { asked, onDrawn }
}

/**
 * The pages already opened, each in its own place, so a swap from Community to the Library is a change of which one is
 * shown. A page out of sight keeps what is on it, and `Activity` stops everything it runs: its keys, timers and asks.
 */
export function KeptPages({ pageKey, showing, ahead, drawAt, children }: {
  pageKey: string
  showing: boolean
  /** Pages nobody has opened yet, drawn out of sight while there is nothing else to do, so the first press finds them there. */
  ahead: readonly Place[]
  drawAt: (path: string) => Place
  children: ReactNode
}) {
  const kept = useRef(new Map<string, ReactNode>())
  for (const { key, page } of ahead) if (!kept.current.has(key)) kept.current.set(key, page)
  const { asked, onDrawn } = useDrawnFirst(drawAt, key => kept.current.has(key))
  if (asked && !kept.current.has(asked.key)) kept.current.set(asked.key, asked.page)
  if (showing && KEEP.has(pageKey)) kept.current.set(pageKey, children)
  const lesson = useLessonBehind(pageKey, drawAt)
  const inLesson = showing && lesson?.key === pageKey
  return (
    <>
      {[...kept.current].map(([key, page]) => (
        <KeptPage key={key} name={key} onDrawn={onDrawn} on={showing && key === pageKey} behind={key === asked?.key && TRIED.has(key)}>{page}</KeptPage>
      ))}
      {lesson && <KeptPage key={`lesson ${lesson.run}`} name={`lesson ${lesson.run}`} onDrawn={onDrawn} on={inLesson} behind={lesson.coming}>{inLesson ? children : lesson.page}</KeptPage>}
      {showing && !inLesson && !KEEP.has(pageKey) ? children : null}
    </>
  )
}
