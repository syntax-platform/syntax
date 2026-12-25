import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useEscape } from '../../core/escape'

const MARGIN = 8

/**
 * The words that stand over a day or a bar while it is pointed at, pressed or focused. `rootRef` goes on what holds the
 * chart and `boxRef` on the box of words. The box stands over the mark, even past the top of the chart, and under it
 * only when the window has no room above.
 */
export function useReadout<T>() {
  const rootRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLElement>(null)
  const [shown, setShown] = useState<{ item: T; element: HTMLElement; keyboard: boolean } | null>(null)
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)

  const show = useCallback((item: T, element: HTMLElement, keyboard: boolean) => setShown({ item, element, keyboard }), [])
  const hide = useCallback(() => {
    setShown(null)
    setAt(null)
  }, [])

  useLayoutEffect(() => {
    const box = boxRef.current
    if (!shown || !rootRef.current || !box) return
    const root = rootRef.current.getBoundingClientRect()
    const mark = shown.element.getBoundingClientRect()
    const x = mark.left - root.left + mark.width / 2 - box.offsetWidth / 2
    const above = mark.top - box.offsetHeight - 10
    setAt({
      x: Math.round(Math.max(MARGIN, Math.min(x, root.width - box.offsetWidth - MARGIN))),
      y: Math.round((above < MARGIN ? mark.bottom + 10 : above) - root.top),
    })
  }, [shown])

  useEscape(shown !== null, hide)

  useEffect(() => {
    if (!shown) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node | null)) hide()
    }
    // A touch that turned out to scroll the page asked for nothing.
    const onScroll = () => {
      if (!shown.keyboard) hide()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('pointercancel', hide)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('pointercancel', hide)
      window.removeEventListener('scroll', onScroll)
    }
  }, [shown, hide])

  return { rootRef, boxRef, shown, show, hide, style: at ? { transform: `translate(${at.x}px, ${at.y}px)` } : undefined }
}

/** Only a mouse points without pressing. */
export const isMouse = (event: { pointerType: string }) => !event.pointerType || event.pointerType === 'mouse'
