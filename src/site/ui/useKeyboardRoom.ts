import { useEffect, type RefObject } from 'react'

/** A phone's keyboard covers the foot of what fills the window without telling it. While something in `el` is written in,
 *  `--keyboard` on it is how much is covered, so that it can be as tall as what is left. */
export function useKeyboardRoom(el: RefObject<HTMLElement | null>, { alone = false }: {
  /** Nothing behind it scrolls, so what the browser slid up to show the field can be put back. */
  alone?: boolean
} = {}): void {
  useEffect(() => {
    const seen = window.visualViewport
    if (!seen) return
    const fit = () => {
      const writing = document.activeElement?.closest('input, textarea, [contenteditable="true"]') && el.current?.contains(document.activeElement)
      const covered = writing && seen.scale === 1 ? window.innerHeight - seen.height : 0
      el.current?.style.setProperty('--keyboard', `${covered > 100 ? covered : 0}px`)
      if (alone && covered > 100 && seen.offsetTop > 0) window.scrollTo(0, 0)
    }
    // Safari also slides the page up while someone types near the keyboard. It is put back once that has stopped.
    let still = 0
    const slid = () => {
      window.clearTimeout(still)
      still = window.setTimeout(fit, 80)
    }
    seen.addEventListener('resize', fit)
    if (alone) seen.addEventListener('scroll', slid)
    return () => {
      window.clearTimeout(still)
      seen.removeEventListener('resize', fit)
      seen.removeEventListener('scroll', slid)
    }
  }, [el, alone])
}
