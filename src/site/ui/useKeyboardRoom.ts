import { useEffect, type RefObject } from 'react'

/** How tall 100dvh is. Safari makes `innerHeight` less while its view is slid up over a keyboard, and this stays. */
function windowHeight(): number {
  const probe = document.createElement('i')
  probe.style.cssText = 'position: fixed; height: 100dvh; visibility: hidden'
  document.body.append(probe)
  const tall = probe.offsetHeight
  probe.remove()
  return tall || window.innerHeight
}

/** A phone's keyboard covers the foot of what fills the window without telling it. While something in `el` is written in,
 *  `--keyboard` on it is how much is covered, so that it can be as tall as what is left. */
export function useKeyboardRoom(el: RefObject<HTMLElement | null>, { alone = false }: {
  /** It fills the window and nothing behind it scrolls. `--slid` on it is how far the browser slid its view up to show
   *  the field, so that it can follow: no page can slide that back. */
  alone?: boolean
} = {}): void {
  useEffect(() => {
    const seen = window.visualViewport
    if (!seen) return
    const fit = () => {
      const writing = document.activeElement?.closest('input, textarea, [contenteditable="true"]') && el.current?.contains(document.activeElement)
      const covered = writing && seen.scale === 1 ? Math.round(windowHeight() - seen.height) : 0
      const up = covered > 100
      el.current?.style.setProperty('--keyboard', `${up ? covered : 0}px`)
      if (!alone) return
      if (up && window.scrollY > 0) window.scrollTo(0, 0)
      el.current?.style.setProperty('--slid', `${up ? Math.round(seen.offsetTop) : 0}px`)
    }
    // Safari slides once as the keyboard comes, and again while someone types near it. It is followed once that has stopped.
    let still = 0
    const slid = () => {
      window.clearTimeout(still)
      still = window.setTimeout(fit, 80)
    }
    seen.addEventListener('resize', fit)
    if (alone) {
      seen.addEventListener('scroll', slid)
      window.addEventListener('scroll', slid)
    }
    return () => {
      window.clearTimeout(still)
      seen.removeEventListener('resize', fit)
      seen.removeEventListener('scroll', slid)
      window.removeEventListener('scroll', slid)
    }
  }, [el, alone])
}
