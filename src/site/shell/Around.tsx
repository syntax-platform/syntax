import { Activity, useLayoutEffect, useRef, type ReactNode } from 'react'
import { keepShown, STAYS_LAID_OUT, useAsleep } from '../ui/ready'
import './around.css'

/**
 * What stands round a page: the bar and the row of places. A page with the window to itself puts it to sleep. `Activity`
 * stops everything it runs and would throw away its styles and layout, and working those out again was most of what leaving
 * a lesson cost, so around.css keeps it out of sight instead.
 * `at` is all that decides how it looks. Woken for another place it is there at once, with nothing seen to move.
 */
export function Around({ asleep, at, children }: { asleep: boolean; at: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const sleeps = asleep && STAYS_LAID_OUT
  const sleptAt = useRef<string | null>(null)
  useLayoutEffect(() => {
    const el = root.current!
    if (sleeps) {
      sleptAt.current = at
      return keepShown(el)
    }
    if (sleptAt.current !== null && sleptAt.current !== at) {
      for (const move of el.getAnimations?.({ subtree: true }) ?? []) if (move instanceof CSSTransition) move.cancel()
    }
    sleptAt.current = null
  }, [sleeps, at])
  useAsleep(root, sleeps)
  return (
    <div ref={root} className="sx-around" data-asleep={sleeps || undefined}>
      <Activity mode={asleep ? 'hidden' : 'visible'}>{children}</Activity>
    </div>
  )
}
