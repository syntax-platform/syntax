import { Activity, startTransition, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useShownTheme } from '../core/theme/colorMode'
import { whenIdle } from '../core/whenIdle'
import { useLessonDoorRun } from '../shell/lessonDoor'
import { DrawnAhead, STAYS_LAID_OUT } from '../ui/ready'
import './keptPages.css'

/** Pages the bar and the menu lead to. Once opened they stay, so coming back does not build them again. */
const KEEP = new Set(['library', 'community', 'maker', 'profile', 'settings', 'add', 'create', 'whats-new'])

/** What a page does as it comes in, taken back to its start. */
function comingIn(el: HTMLElement): Animation[] {
  const found = el.getAnimations({ subtree: true }).filter(animation => animation instanceof CSSAnimation && animation.effect?.getComputedTiming().iterations !== Infinity)
  for (const animation of found) animation.cancel()
  return found
}

/**
 * One page, out of sight while another is shown. `Activity` stops everything it runs and also gives it `display: none`,
 * which throws away its styles and layout, and working those out again is most of what a visit costs a phone. That is
 * taken off again here, and keptPages.css keeps the page out of sight, unpainted, with its layout as it was.
 */
function KeptPage({ on, children }: { on: boolean; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const [ahead] = useState(!on)
  const theme = useShownTheme()
  const laidOutIn = useRef<string | null>(null)
  /** Looked for while the page sleeps: to ask for them works out every style on it, which no press should wait for. */
  const entrance = useRef<Animation[] | null>(null)
  useLayoutEffect(() => {
    const el = root.current!
    if (!STAYS_LAID_OUT) return
    if (on) {
      if (laidOutIn.current) {
        el.toggleAttribute('data-again')
        for (const animation of entrance.current ?? comingIn(el)) animation.play()
      }
      entrance.current = null
      laidOutIn.current = null
      return
    }
    let idle = () => {}
    const pages = () => [...el.children] as HTMLElement[]
    const lay = () => {
      for (const page of pages()) page.style.removeProperty('display')
      idle()
      idle = whenIdle(() => {
        pages().forEach(page => void page.offsetHeight)
        // What stands ready inside it is apart from it, and is laid out by itself.
        for (const ready of el.querySelectorAll<HTMLElement>('.sx-ready[data-away] > *')) void ready.offsetHeight
        entrance.current = [...(entrance.current ?? []), ...comingIn(el)]
      })
    }
    // In the other theme it starts afresh, or every colour on it would fade over once it is shown.
    if (laidOutIn.current && laidOutIn.current !== theme) {
      entrance.current = null
      for (const page of pages()) {
        page.style.setProperty('display', 'none', 'important')
        void page.offsetHeight
      }
    }
    laidOutIn.current = theme
    lay()
    // A page nobody has opened yet is put in here later, when React has the time.
    const added = new MutationObserver(lay)
    added.observe(el, { childList: true })
    return () => {
      added.disconnect()
      idle()
    }
  }, [on, theme])
  return (
    <div ref={root} className="sx-kept-page" data-away={!on || undefined} hidden={!on && !STAYS_LAID_OUT}>
      <DrawnAhead value={ahead}><Activity mode={on ? 'visible' : 'hidden'}>{children}</Activity></DrawnAhead>
    </div>
  )
}

type Place = { key: string; page: ReactNode }

/**
 * The lesson behind the colour that is growing over the window. It is drawn out of sight meanwhile, a little at a time, and
 * once it is left it is taken apart in a quiet moment. Every opening has its own, so a lesson starts from what was saved.
 */
function useLessonBehind(pageKey: string, draw: (path: string) => Place): (Place & { run: number }) | null {
  const run = useLessonDoorRun()
  const [behind, setBehind] = useState<{ run: number; path: string } | null>(null)
  useEffect(() => {
    if (run?.way === 'in' && STAYS_LAID_OUT) startTransition(() => setBehind({ run: run.id, path: run.path }))
  }, [run])
  const lesson = behind && { run: behind.run, ...draw(behind.path) }
  const over = lesson !== null && run === null && lesson.key !== pageKey
  useEffect(() => (over ? whenIdle(() => startTransition(() => setBehind(null))) : undefined), [over])
  return lesson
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
  if (showing && KEEP.has(pageKey)) kept.current.set(pageKey, children)
  const lesson = useLessonBehind(pageKey, drawAt)
  const inLesson = showing && lesson?.key === pageKey
  return (
    <>
      {[...kept.current].map(([key, page]) => (
        <KeptPage key={key} on={showing && key === pageKey}>{page}</KeptPage>
      ))}
      {lesson && <KeptPage key={`lesson ${lesson.run}`} on={inLesson}>{inLesson ? children : lesson.page}</KeptPage>}
      {showing && !inLesson && !KEEP.has(pageKey) ? children : null}
    </>
  )
}
