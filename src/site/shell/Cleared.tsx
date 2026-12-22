import { useLayoutEffect, useRef, type RefObject } from 'react'
import { useShownTheme } from '../core/theme/colorMode'
import { clearBox, clearS } from './clearing'
import './cleared.css'

function useDrawn(ref: RefObject<HTMLElement | null>, draw: (box: HTMLElement, theme: 'light' | 'dark') => void) {
  const theme = useShownTheme()
  const latest = useRef(draw)
  latest.current = draw
  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    const again = () => latest.current(box, theme)
    again()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(again)
    watch.observe(box)
    return () => watch.disconnect()
  }, [ref, theme])
}

/** Put first in a row of words or buttons that stands on the landscape, so they read on any part of it. */
export function Cleared() {
  const box = useRef<HTMLSpanElement>(null)
  useDrawn(box, (el, theme) => clearBox(el.firstElementChild as HTMLCanvasElement, el.offsetWidth, el.offsetHeight, theme))
  return (
    <span ref={box} className="sx-cleared" aria-hidden="true">
      <canvas className="sx-pixels" />
    </span>
  )
}

/** The same behind the S, in its shape: a little when it rests, and more of it when it can be pressed (home.css). */
export function ClearedS() {
  const box = useRef<HTMLSpanElement>(null)
  useDrawn(box, (el, theme) => {
    const [rest, more] = el.children as unknown as [HTMLCanvasElement, HTMLCanvasElement]
    clearS(rest, el.offsetWidth, 3.2, AROUND, theme)
    clearS(more, el.offsetWidth, 4.6, AROUND, theme)
  })
  return (
    <span ref={box} className="sx-cleared-s" aria-hidden="true">
      <canvas className="sx-pixels" />
      <canvas className="sx-pixels" data-more />
    </span>
  )
}

/** The room round the S that its clearing may use, in the S's own units: past its widest, so its box never cuts it. */
const AROUND = 8
