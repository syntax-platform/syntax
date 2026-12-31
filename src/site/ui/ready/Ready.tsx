import { createContext, startTransition, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useShownTheme } from '../../core/theme/colorMode'
import { whenIdle } from '../../core/whenIdle'
import './ready.css'

/** An older browser can only take something off the screen by forgetting how it was laid out. */
export const STAYS_LAID_OUT = typeof CSS !== 'undefined' && Boolean(CSS.supports?.('content-visibility', 'hidden'))

/** Whether what may be opened is made before it is. In a test only what was asked for is there. */
export const MAKES_AHEAD = STAYS_LAID_OUT && typeof IntersectionObserver !== 'undefined' && import.meta.env.MODE !== 'test'

/** Whether a page was first drawn out of sight, before anyone went to it. What opens on it is then made along with it. */
export const DrawnAhead = createContext(false)

/** How many of a list are made along with their page: about as many as a window shows. */
export const FIRST_OF_LIST = 8

/**
 * Whether what opens inside `near` should be there yet: from the first time it is open, or before that once `near` is
 * close to the window and there is nothing else to do. Not while it is not `wanted`. `index` is where it is in its list.
 */
export function useMadeAhead(near: RefObject<Element | null>, open: boolean, index: number, wanted = true): boolean {
  const along = useContext(DrawnAhead) && MAKES_AHEAD && wanted && index < FIRST_OF_LIST
  const [made, setMade] = useState(open || along)
  if (open && !made) setMade(true)
  useEffect(() => {
    if (made || !wanted || !MAKES_AHEAD) return
    let idle = () => {}
    const seen = new IntersectionObserver(([entry]) => {
      idle()
      if (entry!.isIntersecting) idle = whenIdle(() => startTransition(() => setMade(true)))
    }, { rootMargin: '50%' })
    seen.observe(near.current!)
    return () => {
      idle()
      seen.disconnect()
    }
  }, [near, made, wanted])
  return open || (made && MAKES_AHEAD)
}

/**
 * `Activity` puts what is in it out of sight with `display: none`, which throws its styles and layout away, and does so again
 * every time something in it is drawn anew. Takes that off, now and each time, for what has its own way of being out of sight.
 */
export function keepShown(root: HTMLElement, shown?: () => void): () => void {
  const show = () => {
    for (const part of root.children as HTMLCollectionOf<HTMLElement>) {
      if (part.style.display === 'none') part.style.removeProperty('display')
      hidden.observe(part, { attributeFilter: ['style'] })
    }
  }
  const hidden = new MutationObserver(show)
  const added = new MutationObserver(() => {
    show()
    shown?.()
  })
  show()
  shown?.()
  added.observe(root, { childList: true })
  return () => {
    hidden.disconnect()
    added.disconnect()
  }
}

/** Forgets how these were styled. Kept in another theme, every colour on them would fade over once they are shown. */
export function startAfresh(parts: readonly HTMLElement[]): void {
  for (const part of parts) {
    part.style.setProperty('display', 'none', 'important')
    void part.offsetHeight
    part.style.removeProperty('display')
  }
}

/**
 * What never ends goes on out of sight too, and has the browser prepare a picture for every frame of whatever is on screen.
 * It stands still by its speed: paused from here, it would no longer listen to its own styles for when to rest.
 */
function standStill(root: HTMLElement): { animation: Animation; speed: number }[] {
  const loops = (root.getAnimations?.({ subtree: true }) ?? [])
    .filter(({ playbackRate, effect }) => playbackRate !== 0 && effect?.getComputedTiming().iterations === Infinity)
    .map(animation => ({ animation, speed: animation.playbackRate }))
  for (const { animation } of loops) animation.playbackRate = 0
  return loops
}

/**
 * Keeps something out of sight laid out, and what never ends in it still: now, and again in a quiet moment after anything
 * in it has changed, such as a list that came later, or a font has come in, which has the browser lay out every word on
 * every page once more. Otherwise the press that shows it would do that work. Each of its `parts` has a quiet moment of its
 * own, so a press that comes in between waits for one of them at most.
 */
export function keepLaidOut(root: HTMLElement, parts: () => readonly Element[], turn?: Parameters<typeof whenIdle>[1], laid?: () => void): () => void {
  const still: ReturnType<typeof standStill> = []
  const lay = (left?: readonly Element[]): (() => void) => whenIdle(() => {
    const [part, ...rest] = left ?? parts()
    void (part as HTMLElement | undefined)?.offsetHeight
    if (rest.length) return void (off = lay(rest))
    still.push(...standStill(root))
    laid?.()
  }, turn)
  let off = lay()
  const again = () => {
    off()
    off = lay()
  }
  const changed = new MutationObserver(again)
  changed.observe(root, { childList: true, characterData: true, attributes: true, subtree: true })
  document.fonts?.addEventListener?.('loadingdone', again)
  return () => {
    changed.disconnect()
    document.fonts?.removeEventListener?.('loadingdone', again)
    off()
    for (const { animation, speed } of still) animation.playbackRate = speed
  }
}

/** For something its own styles take out of sight with `content-visibility`: what is in it is laid out in a quiet moment. */
export function useAsleep(root: RefObject<HTMLElement | null>, asleep: boolean): void {
  const theme = useShownTheme()
  const laidOutIn = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (!asleep || !STAYS_LAID_OUT) return void (laidOutIn.current = null)
    const parts = [...root.current!.children] as HTMLElement[]
    if (laidOutIn.current && laidOutIn.current !== theme) startAfresh(parts)
    laidOutIn.current = theme
    return keepLaidOut(root.current!, () => parts)
  }, [root, asleep, theme])
}

/** Something that opens in place. Shut it takes no room and is out of reach, with its styles and layout kept, so opening it is one step. */
export function Ready({ on, className, children }: { on: boolean; className?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (on) return
    return whenIdle(() => { for (const child of root.current?.children ?? []) void (child as HTMLElement).offsetHeight })
  }, [on, children])
  return <div ref={root} className={className ? `sx-ready ${className}` : 'sx-ready'} data-asleep={!on || undefined}>{children}</div>
}
