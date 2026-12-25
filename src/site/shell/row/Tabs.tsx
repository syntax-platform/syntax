import { memo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { openHome, type NavigateOptions } from '../place'
import { TheS } from '../TheS'
import { TabArt, type TabArtName } from './tabArt'
import './tabs.css'

const TABS: readonly { id: string; label: string; path: string; within: RegExp; art?: TabArtName }[] = [
  { id: 'library', label: 'Library', path: '/library', within: /^\/(library|course)(\/|$)/, art: 'library' },
  { id: 'community', label: 'Community', path: '/community', within: /^\/(community|maker)(\/|$)/, art: 'community' },
  { id: 'home', label: 'Home', path: '/', within: /^\/$/ },
  { id: 'create', label: 'Create', path: '/create', within: /^\/create(\/|$)/, art: 'create' },
  { id: 'profile', label: 'Profile', path: '/profile', within: /^\/(profile|settings|add|whats-new)(\/|$)/, art: 'profile' },
]

export interface TabsProps {
  path: string
  /** Home shows its courses, and not only the S. */
  open: boolean
  /** Your own picture, once you are signed in. */
  you: ReactNode
  onNavigate: (path: string, options?: NavigateOptions) => void
}

/**
 * The places under the thumb, with the S in the middle, where the bar rises to hold it. A tab lights up the moment it is
 * touched, and the light follows the finger along the bar; the page is only put on screen once that has been seen, so a
 * slow phone never keeps the finger waiting for an answer.
 */
export const Tabs = memo(function Tabs({ path, open, you, onNavigate }: TabsProps) {
  /** Touched, or on its way: `from` is where it was pressed, so arriving anywhere ends it. */
  const [pressed, setPressed] = useState<{ id: string; from: string } | null>(null)
  if (pressed && pressed.from !== path) setPressed(null)
  const bar = useRef<HTMLElement>(null)
  const lifted = useRef(0)
  /** Where the finger came down, and which tab it is over now. */
  const finger = useRef<{ start: string; now: string } | null>(null)
  const here = TABS.find(tab => tab.within.test(path))?.id
  const lit = pressed?.id ?? here
  const at = TABS.findIndex(tab => tab.id === lit)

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
      style={{ '--at': Math.max(0, at) } as CSSProperties}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <span className="sx-tabs-hill" aria-hidden="true">
        <svg viewBox="0 0 176 30" focusable="false"><path d="M0 30C40 30 46 1 88 1S136 30 176 30" /></svg>
      </span>
      <i className="sx-tabs-ground" />
      <i className="sx-tabs-light" hidden={at < 0} />
      {TABS.map(({ id, label, path: to, art }) => (
        <a
          key={id}
          href={to}
          className={art ? 'sx-tab' : 'sx-tab is-home'}
          data-lit={lit === id || undefined}
          aria-current={here === id ? 'page' : undefined}
          data-testid={`place-${id}`}
          draggable={false}
          onClick={press(id)}
        >
          <span className="sx-tab-icon">
            {id === 'profile' && you ? <span className="sx-tab-you">{you}</span> : art ? <><TabArt name={art} lit={false} /><TabArt name={art} lit /></> : <TheS />}
          </span>
          <span className="sx-tab-name">{label}</span>
        </a>
      ))}
    </nav>
  )
})
