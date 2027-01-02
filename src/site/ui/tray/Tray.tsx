import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown } from 'lucide-react'
import { useEscape } from '../../core/escape'
import { quietFocus } from '../quietFocus'
import './tray.css'

/** Let go past this part of its height, or at this speed in px a millisecond, it goes down. */
const FAR = 0.25
const FAST = 0.4

/** A finger that pulls down from the top of what scrolls takes the card with it; every other movement is the browser's. */
function followFinger(el: HTMLElement, scroll: HTMLElement, close: () => void): () => void {
  let from: { x: number; y: number; at: number } | null = null
  let down = 0
  const start = (event: TouchEvent) => {
    const touch = event.touches[0]!
    from = event.touches.length === 1 && scroll.scrollTop <= 0 ? { x: touch.clientX, y: touch.clientY, at: event.timeStamp } : null
    down = 0
  }
  const move = (event: TouchEvent) => {
    if (!from) return
    const touch = event.touches[0]!
    const by = touch.clientY - from.y
    if (!down && (by <= 0 || Math.abs(touch.clientX - from.x) > by)) return void (from = null)
    event.preventDefault()
    down = Math.max(1, by)
    el.dataset.held = ''
    el.style.transform = `translateY(${down}px)`
  }
  const end = (event: TouchEvent) => {
    if (!from || !down) return
    const speed = down / Math.max(1, event.timeStamp - from.at)
    from = null
    delete el.dataset.held
    el.style.transform = ''
    if (event.type !== 'touchcancel' && (speed > FAST || down > el.offsetHeight * FAR)) close()
  }
  el.addEventListener('touchstart', start, { passive: true })
  el.addEventListener('touchmove', move, { passive: false })
  el.addEventListener('touchend', end)
  el.addEventListener('touchcancel', end)
  return () => {
    el.removeEventListener('touchstart', start)
    el.removeEventListener('touchmove', move)
    el.removeEventListener('touchend', end)
    el.removeEventListener('touchcancel', end)
  }
}

/**
 * A card that comes up from behind the row of places in a hand, and goes back down behind it. The page stays in use over
 * it: pressing something else there only changes what the card shows. Anything that must be answered first is a `Sheet`.
 */
export function Tray({ open, onClose, name, shows, id, testId, className, style, children }: {
  open: boolean
  onClose: () => void
  name: string
  /** Which thing it shows. Another one starts at its own top. */
  shows: string
  id: string
  testId: string
  className?: string
  style?: CSSProperties
  children: ReactNode
}) {
  const root = useRef<HTMLDivElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const opener = useRef<Element | null>(null)
  const latest = useRef(onClose)
  latest.current = onClose
  useEscape(open, onClose)
  useEffect(() => followFinger(root.current!, scroll.current!, () => latest.current()), [])

  useLayoutEffect(() => {
    if (open) scroll.current!.scrollTop = 0
  }, [open, shows])

  // The row of places lies over its foot, and has more frost while it does (shell/row/row.css).
  useEffect(() => {
    document.documentElement.toggleAttribute('data-tray', open)
    return () => void document.documentElement.toggleAttribute('data-tray', false)
  }, [open])

  useEffect(() => {
    if (!open) return
    opener.current = document.activeElement
    root.current!.focus({ preventScroll: true })
    return () => {
      if (root.current?.contains(document.activeElement) && opener.current instanceof HTMLElement && opener.current.isConnected) quietFocus(opener.current)
    }
  }, [open])

  return createPortal(
    <div ref={root} id={id} className={`sx-rise${className ? ` ${className}` : ''}`} style={style} role="region" aria-label={name} tabIndex={-1} data-open={open || undefined} inert={!open} data-testid={testId}>
      <div ref={scroll} key={shows} className="sx-rise-scroll">{children}</div>
      <button type="button" className="sx-rise-close" aria-label="Close" onClick={onClose}>
        <ChevronDown size={24} strokeWidth={2.4} aria-hidden="true" />
      </button>
    </div>,
    document.body,
  )
}
