import { createContext, startTransition, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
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

/** Something that opens in place. Shut it takes no room and is out of reach, with its styles and layout kept, so opening it is one step. */
export function Ready({ on, className, children }: { on: boolean; className?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (on) return
    return whenIdle(() => { for (const child of root.current?.children ?? []) void (child as HTMLElement).offsetHeight })
  }, [on, children])
  return <div ref={root} className={className ? `sx-ready ${className}` : 'sx-ready'} data-away={!on || undefined}>{children}</div>
}
