import { memo, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { openHome, type NavigateOptions } from '../place'
import { TheS } from '../TheS'
import './tabs.css'

/** The two places one goes to most. The others are in your picture's menu (frame/ProfileMenu.tsx). */
const TABS = [
  { id: 'home', label: 'Home', path: '/', within: /^\/$/ },
  { id: 'library', label: 'Library', path: '/library', within: /^\/(library|course)(\/|$)/ },
] as const

export interface TabsProps {
  path: string
  /** Home shows its courses, and not only the S. */
  open: boolean
  onNavigate: (path: string, options?: NavigateOptions) => void
}

/**
 * Home and Library under the thumb, on one low bar. The light goes to a tab the moment it is touched and follows the
 * finger along the bar; the page is only put on screen once that has been seen, so a slow phone never keeps the finger
 * waiting for an answer.
 */
export const Tabs = memo(function Tabs({ path, open, onNavigate }: TabsProps) {
  /** Touched, or on its way: `from` is where it was pressed, so arriving anywhere ends it. */
  const [pressed, setPressed] = useState<{ id: string; from: string } | null>(null)
  if (pressed && pressed.from !== path) setPressed(null)
  const bar = useRef<HTMLElement>(null)
  const lifted = useRef(0)
  /** Where the finger came down, and which tab it is over now. */
  const finger = useRef<{ start: string; now: string } | null>(null)
  const here = TABS.find(tab => tab.within.test(path))?.id
  const lit = pressed?.id ?? here

  const go = (id: string) => {
    window.clearTimeout(lifted.current)
    const to = TABS.find(tab => tab.id === id)!.path
    if (to === path) {
      setPressed(null)
      // Pressed where you already are: back to the top, as on every phone. The S at the top of Home closes and opens it.
      const list = to === '/' ? document.querySelector('.sx-home-scroll') : document.scrollingElement
      if (to === '/' && (!open || !list || list.scrollTop < 8)) return openHome(!open)
      return (to === '/' ? list! : window).scrollTo({ top: 0, behavior: 'smooth' })
    }
    setPressed({ id, from: path })
    // The next frame shows the tab; the page is built after it.
    requestAnimationFrame(() => window.setTimeout(() => onNavigate(to, { open: true })))
  }

  const over = (event: PointerEvent) => {
    const { left, width } = bar.current!.getBoundingClientRect()
    const index = Math.floor(((event.clientX - left) / width) * TABS.length)
    return TABS[Math.min(TABS.length - 1, Math.max(0, index))]!.id
  }
  const down = (event: PointerEvent) => {
    if (event.button !== 0) return
    window.clearTimeout(lifted.current)
    const id = over(event)
    finger.current = { start: id, now: id }
    setPressed({ id, from: path })
  }
  const move = (event: PointerEvent) => {
    if (!finger.current) return
    const id = over(event)
    if (id === finger.current.now) return
    finger.current.now = id
    setPressed({ id, from: path })
  }
  const up = (event: PointerEvent) => {
    const held = finger.current
    finger.current = null
    if (!held) return
    // Let go far above the bar, nothing was chosen. Let go on the tab it began on, the press itself follows.
    const chosen = event.type === 'pointerup' && event.clientY > bar.current!.getBoundingClientRect().top - 60
    if (chosen && held.now !== held.start) return go(held.now)
    lifted.current = window.setTimeout(() => setPressed(null), chosen ? 120 : 0)
  }
  const press = (id: string) => (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    go(id)
  }

  return (
    <nav
      ref={bar}
      className="sx-tabs"
      aria-label="Places"
      data-lit={lit}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <i className="sx-tabs-light" aria-hidden="true" />
      {TABS.map(({ id, label, path: to }) => (
        <a
          key={id}
          href={to}
          className="sx-tab"
          data-lit={lit === id || undefined}
          aria-current={here === id ? 'page' : undefined}
          data-testid={`place-${id}`}
          draggable={false}
          onClick={press(id)}
        >
          <span className="sx-tab-icon">
            {/* The library's own drawing; the first frame (index.html) has the same one. */}
            {id === 'home' ? <TheS /> : <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3.5 4.5h4.4v15H3.5zM10 4.5h4.4v15H10zM16.4 5.6l3-.8 3.3 13.9-3 .8z" /></svg>}
          </span>
          {label}
        </a>
      ))}
    </nav>
  )
})
