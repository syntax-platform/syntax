import { Activity, memo, startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useShownTheme } from '../core/theme/colorMode'
import { drawAhead, whenIdle } from '../core/whenIdle'
import { drawsPages } from '../frame/routePreload'
import { Behind, Unhurried } from '../shell/behind'
import { DrawnAhead, keepLaidOut, keepShown, startAfresh, STAYS_LAID_OUT } from '../ui/ready'
import { afterPictures, Unopened, useLessonsBehind, type Place } from './lessonsBehind'
import './keptPages.css'

/** Pages the bar and the menu lead to. Once opened they stay, so coming back does not build them again. */
const KEEP = new Set(['library', 'community', 'maker', 'profile', 'settings', 'add', 'create', 'whats-new'])

/** Pages with much to measure and draw once they run. Pressed for the first time, they run out of sight before they move in. */
const RUNS_FIRST = new Set(['community', 'profile'])

/** Whether a lesson nobody has opened yet runs out of sight now: once, from one quiet moment to the next. */
function useTriedOut(tries: boolean, on: boolean): boolean {
  const [turn, setTurn] = useState<'waits' | 'runs' | 'done'>('waits')
  if (on && turn !== 'done') setTurn('done')
  useEffect(() => {
    if (!tries || turn === 'done' || !STAYS_LAID_OUT) return
    if (turn === 'waits') return drawAhead(() => setTurn('runs'), () => setTurn('waits'))
    // What learns its size from a picture that was drawn has had one by then, and what takes many quiet moments goes first.
    let idle = () => {}
    const pictures = afterPictures(3, () => { idle = whenIdle(() => startTransition(() => setTurn('done')), 'settle') })
    return () => {
      pictures()
      idle()
    }
  }, [turn, tries])
  return turn === 'runs' && !on
}

/** What a page does as it comes in, taken back to its start. */
function comingIn(el: HTMLElement): Animation[] {
  const found = el.getAnimations({ subtree: true }).filter(animation => animation instanceof CSSAnimation && animation.effect?.getComputedTiming().iterations !== Infinity)
  for (const animation of found) animation.cancel()
  return found
}

/**
 * One page, out of sight while another is shown. `Activity` stops everything it runs and would throw away its styles and
 * layout, and working those out again is most of what a visit costs a phone, so keptPages.css keeps the page out of sight
 * instead, unpainted, with its layout as it was. A change of page draws the two it changes and none of the others. A page that is `behind` the lesson's cover, or pressed and about to move in,
 * runs out of sight too, so that it has measured itself by the time it is shown.
 * What answers a person asks `useBehind` first.
 * A lesson nobody has opened `tries` itself out, and measures itself as it wakes, so it is really laid out while it runs: in
 * Chrome, sizes read at that moment under `content-visibility: hidden` are the ones from before.
 */
const KeptPage = memo(function KeptPage({ name, on, behind = false, tries = false, onDrawn, children }: { name: string; on: boolean; behind?: boolean; tries?: boolean; onDrawn: (name: string, el: HTMLElement) => void; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const [ahead] = useState(!on)
  /** Only a lesson does anything else until it is seen. Told to every page, React would look through all of it for who asks, in the press that shows it. */
  const [seen, setSeen] = useState(on || !tries)
  if (on && !seen) setSeen(true)
  const theme = useShownTheme()
  /** It runs in a moment after the one that laid it out, so neither is long. */
  const [laid, setLaid] = useState(false)
  const unseen = useTriedOut(ahead && laid && tries, on) || (behind && !on)
  const runs = tries && unseen && !on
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
    if (laidOutIn.current && laidOutIn.current !== theme) {
      entrance.current = null
      startAfresh(pages())
    }
    laidOutIn.current = theme
    // A page nobody has opened yet is put in here later, when React has the time.
    const shown = keepShown(el, () => { if (el.firstChild) onDrawn(name, el) })
    // What stands ready inside a page is apart from it, and is laid out by itself.
    const parts = () => [...pages(), ...el.querySelectorAll('.sx-ready[data-asleep] > *')]
    const stop = keepLaidOut(el, parts, tries ? 'ahead' : 'then', () => {
      entrance.current = [...(entrance.current ?? []), ...comingIn(el)]
      if (el.firstChild) setLaid(true)
    })
    return () => {
      shown()
      stop()
    }
  }, [on, unseen, theme, name, tries, onDrawn])
  // Only then can the keyboard reach it, so Tab puts it out of reach. To be inert always is a style of everything in it.
  useLayoutEffect(() => {
    if (!runs) return
    const el = root.current!
    const tab = (event: KeyboardEvent) => { if (event.key === 'Tab') el.inert = true }
    window.addEventListener('keydown', tab, true)
    return () => {
      window.removeEventListener('keydown', tab, true)
      if (el.inert) el.inert = false
    }
  }, [runs])
  return (
    <div ref={root} className="sx-kept-page" data-asleep={!on || undefined} data-runs={runs || undefined} aria-hidden={runs || undefined} hidden={!on && !STAYS_LAID_OUT}>
      <DrawnAhead value={ahead}><Behind value={!seen}><Unhurried value={!seen && !behind}><Activity mode={on || unseen ? 'visible' : 'hidden'}>{children}</Activity></Unhurried></Behind></DrawnAhead>
    </div>
  )
})

const KeptLesson = memo(function KeptLesson({ id, path, on, coming, opened, onBroken, onDrawn, children }: { id: number; path: string; on: boolean; coming: boolean; opened: boolean; onBroken: (id: number, path: string) => void; onDrawn: (name: string, el: HTMLElement) => void; children: ReactNode }) {
  return (
    <KeptPage name={`lesson ${id}`} onDrawn={onDrawn} on={on} behind={coming} tries>
      <Unopened id={id} path={path} opened={opened} onBroken={onBroken}>{children}</Unopened>
    </KeptPage>
  )
})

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
      const runs = RUNS_FIRST.has(place.key)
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
  drawAt: (path: string, search?: string, opened?: boolean) => Place
  children: ReactNode
}) {
  const kept = useRef(new Map<string, ReactNode>())
  for (const { key, page } of ahead) if (!kept.current.has(key)) kept.current.set(key, page)
  const { asked, onDrawn } = useDrawnFirst(drawAt, key => kept.current.has(key))
  if (asked && !kept.current.has(asked.key)) kept.current.set(asked.key, asked.page)
  if (showing && KEEP.has(pageKey)) kept.current.set(pageKey, children)
  const lessons = useLessonsBehind(pageKey, showing, drawAt)
  const inLesson = lessons.some(lesson => lesson.on)
  return (
    <>
      {[...kept.current].map(([key, page]) => (
        <KeptPage key={key} name={key} onDrawn={onDrawn} on={showing && key === pageKey} behind={key === asked?.key && RUNS_FIRST.has(key)}>{page}</KeptPage>
      ))}
      {lessons.map(({ id, path, on, coming, opened, onBroken, page }) => (
        <KeptLesson key={`lesson ${id}`} id={id} path={path} on={on} coming={coming} opened={opened} onBroken={onBroken} onDrawn={onDrawn}>{on ? children : page}</KeptLesson>
      ))}
      {showing && !inLesson && !KEEP.has(pageKey) ? children : null}
    </>
  )
}
