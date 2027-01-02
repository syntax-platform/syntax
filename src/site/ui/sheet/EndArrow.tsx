import { useEffect, useState, type RefObject } from 'react'
import { ArrowDown } from 'lucide-react'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import { Key } from '../key'

/** Less than this under the edge is not worth an arrow. */
const LEAST = 24

/** At the left of a sheet's foot: down to the end of what scrolls and, from there, back up. It is there only if there is more to see. */
export function EndArrow({ scroller, end }: { scroller: RefObject<HTMLElement | null>; /** What stands after everything that scrolls. */ end: RefObject<HTMLElement | null> }) {
  const [more, setMore] = useState(false)
  const [ended, setEnded] = useState(false)
  useEffect(() => {
    const el = scroller.current
    if (!el || !end.current || typeof ResizeObserver === 'undefined' || typeof IntersectionObserver === 'undefined') return
    const size = new ResizeObserver(() => setMore(el.scrollHeight - el.clientHeight > LEAST))
    size.observe(el)
    for (const inside of el.children) size.observe(inside)
    const place = new IntersectionObserver(seen => setEnded(seen.at(-1)!.isIntersecting), { root: el, rootMargin: '0px 0px 4px 0px' })
    place.observe(end.current)
    return () => { size.disconnect(); place.disconnect() }
  }, [scroller, end])
  if (!more) return null
  return (
    <Key
      tone="quiet" size="small" width="words" className="sx-sheet-arrow" data-up={ended || undefined} data-testid="sheet-arrow"
      aria-label={ended ? 'Back to the Top' : 'Go to the Bottom'}
      onClick={() => scroller.current?.scrollTo({ top: ended ? 0 : scroller.current.scrollHeight, behavior: prefersReducedMotion() ? 'instant' : 'smooth' })}
    >
      <ArrowDown size={20} strokeWidth={2.4} aria-hidden="true" />
    </Key>
  )
}
