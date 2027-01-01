import { useEffect, useState, type ReactNode, type RefObject } from 'react'

/** As tall as the bar in sheet.css. */
const TALL = 72

/**
 * For a `bare` sheet: once its title has scrolled up, a small name stands in a coloured bar, so the handle and the X never
 * lie over words. Written first in what scrolls. It takes no room, and only fades.
 */
export function SheetBar({ title, ground, className, children }: { title: RefObject<HTMLElement | null>; /** A picture that fills it. Without one it has the cover's colour. */ ground?: ReactNode; className?: string; children: ReactNode }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const name = title.current
    if (!name || typeof IntersectionObserver === 'undefined') return
    const watch = new IntersectionObserver(seen => {
      const { intersectionRatio, boundingClientRect, rootBounds } = seen.at(-1)!
      setShown(intersectionRatio < 0.5 && boundingClientRect.top < (rootBounds?.top ?? 0))
    }, { root: name.closest('.sx-sheet-scroll'), rootMargin: `-${TALL}px 0px 0px`, threshold: 0.5 })
    watch.observe(name)
    return () => watch.disconnect()
  }, [title])
  return (
    <div className="sx-sheet-bar" aria-hidden="true" data-stays="" data-shown={shown || undefined} data-pictured={ground ? '' : undefined} data-testid="sheet-bar">
      <div className={className}>
        {ground}
        <p>{children}</p>
      </div>
    </div>
  )
}
