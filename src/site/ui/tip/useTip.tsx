// The name of a button that only has a picture, shown when the mouse rests on it: its `aria-label`, and with `data-types`
// what to type instead. One for a whole row of buttons, so going along the row it changes at once.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import './tip.css'

const REST_MS = 60
/** Within this of the last one the next comes at once. */
const WARM_MS = 400
const EDGE = 6

interface Shown { name: string; types?: string; x: number; top: number; bottom: number }

/** `below`: what is over the buttons is being written, and the name keeps off it. */
export function useTip({ below = false }: { below?: boolean } = {}) {
  const [shown, setShown] = useState<Shown | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const on = useRef<Element | null>(null)
  const clock = useRef(0)
  const gone = useRef(-Infinity)

  const hide = useCallback(() => {
    window.clearTimeout(clock.current)
    on.current = null
    setShown(now => { if (now) gone.current = performance.now(); return null })
  }, [])
  useEffect(() => {
    if (!shown) return
    window.addEventListener('scroll', hide, { capture: true, passive: true })
    window.addEventListener('keydown', hide, true)
    return () => { window.removeEventListener('scroll', hide, true); window.removeEventListener('keydown', hide, true) }
  }, [shown, hide])
  useEffect(() => () => window.clearTimeout(clock.current), [])

  // Over the button, or under it where there is no room, and never past the side of the window.
  useLayoutEffect(() => {
    const el = box.current
    if (!el || !shown) return
    const { offsetWidth: wide, offsetHeight: tall } = el
    const left = Math.min(window.innerWidth - wide - EDGE, Math.max(EDGE, shown.x - wide / 2))
    const under = below ? shown.bottom + EDGE + tall < window.innerHeight : shown.top - tall - EDGE < EDGE
    el.style.translate = `${Math.round(left)}px ${Math.round(under ? shown.bottom + EDGE : shown.top - tall - EDGE)}px`
    el.style.setProperty('--beak', `${Math.round(shown.x - left)}px`)
    el.toggleAttribute('data-under', under)
  }, [shown, below])

  const over = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'mouse') return
    const button = (event.target as Element).closest<HTMLElement>('button[aria-label]')
    if (button === on.current) return
    window.clearTimeout(clock.current)
    if (!button) return hide()
    on.current = button
    const show = () => {
      const { left, width, top, bottom } = button.getBoundingClientRect()
      setShown({ name: button.getAttribute('aria-label')!, types: button.dataset.types, x: left + width / 2, top, bottom })
    }
    if (shown || performance.now() - gone.current < WARM_MS) show()
    else clock.current = window.setTimeout(show, REST_MS)
  }

  return {
    /** For what holds the buttons. */
    onTip: { onPointerOver: over, onPointerLeave: hide, onPointerDownCapture: hide },
    tip: shown && createPortal(
      <div ref={box} className="sx-tip" aria-hidden="true">
        <span>{shown.name}</span>
        {shown.types ? <span className="sx-tip-types">Type <kbd>{shown.types}</kbd></span> : null}
      </div>, document.body),
  }
}
