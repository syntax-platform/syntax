import { useEffect, useState } from 'react'

/** The phone's top bar is this tall: a name under it is no longer seen. */
const BAR_HEIGHT = 64

/**
 * True while the page's own big name (the element with this id) can be seen below the phone's
 * top bar. The bar leaves its small copy of the name out until then, so a page never shows its
 * name twice; once the big one scrolls under the bar, the small one fades in.
 * Without an id, or where the browser cannot watch, it is false and the bar always shows the name.
 */
export function useNameOnScreen(id: string | null, page: string): boolean {
  const [onScreen, setOnScreen] = useState(id !== null)

  useEffect(() => {
    if (id === null || typeof IntersectionObserver === 'undefined') {
      setOnScreen(false)
      return
    }
    const seen = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), {
      rootMargin: `-${BAR_HEIGHT}px 0px 0px 0px`,
    })
    const found = document.getElementById(id)
    if (found) {
      seen.observe(found)
      return () => seen.disconnect()
    }
    // The page has not drawn its name yet (still loading): show the bar's copy, and watch for it.
    setOnScreen(false)
    const waiting = new MutationObserver(() => {
      const name = document.getElementById(id)
      if (!name) return
      waiting.disconnect()
      seen.observe(name)
    })
    waiting.observe(document.body, { childList: true, subtree: true })
    return () => {
      waiting.disconnect()
      seen.disconnect()
    }
  }, [id, page])

  return onScreen
}
