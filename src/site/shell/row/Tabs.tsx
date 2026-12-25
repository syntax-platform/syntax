import { memo, useRef, useState, type MouseEvent } from 'react'
import { House, Library, Palette, UsersRound, type LucideIcon } from 'lucide-react'
import { openHome, type NavigateOptions } from '../place'
import './tabs.css'

const TABS: readonly { id: string; label: string; path: string; within: RegExp; icon: LucideIcon }[] = [
  { id: 'home', label: 'Home', path: '/', within: /^\/$/, icon: House },
  { id: 'library', label: 'Library', path: '/library', within: /^\/(library|course)(\/|$)/, icon: Library },
  { id: 'community', label: 'Community', path: '/community', within: /^\/(community|maker)(\/|$)/, icon: UsersRound },
  { id: 'create', label: 'Create', path: '/create', within: /^\/create(\/|$)/, icon: Palette },
]

const ICON = { size: 30, strokeWidth: 2.1, 'aria-hidden': true } as const

/**
 * The places as four tabs under the thumb. A tab lights up the moment it is touched and stays lit, and only then is its
 * page put on screen: a slow phone never keeps the finger waiting for an answer.
 */
export const Tabs = memo(function Tabs({ path, onNavigate }: { path: string; onNavigate: (path: string, options?: NavigateOptions) => void }) {
  /** Touched, or on its way: `from` is where it was pressed, so arriving anywhere ends it. */
  const [pressed, setPressed] = useState<{ id: string; from: string } | null>(null)
  if (pressed && pressed.from !== path) setPressed(null)
  const lifted = useRef(0)
  const here = TABS.find(tab => tab.within.test(path))?.id
  const lit = pressed?.id ?? here

  const press = (id: string, to: string) => (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    window.clearTimeout(lifted.current)
    if (to === path) {
      setPressed(null)
      // Pressed where you already are: back to the top, as on every phone.
      if (to === '/') openHome(true)
      const list = to === '/' ? document.querySelector('.sx-home-scroll') : window
      return list?.scrollTo({ top: 0, behavior: 'smooth' })
    }
    setPressed({ id, from: path })
    // The next frame shows the tab; the page is built after it.
    requestAnimationFrame(() => window.setTimeout(() => onNavigate(to, { open: true })))
  }
  /** Let go somewhere else no press follows, and the light goes back. */
  const lift = () => {
    window.clearTimeout(lifted.current)
    lifted.current = window.setTimeout(() => setPressed(null), 120)
  }

  return (
    <nav className="sx-tabs" aria-label="Places">
      {TABS.map(({ id, label, path: to, icon: Icon }) => (
        <a
          key={id}
          href={to}
          className="sx-tab"
          data-lit={lit === id || undefined}
          aria-current={here === id ? 'page' : undefined}
          data-testid={`place-${id}`}
          draggable={false}
          onPointerDown={event => {
            if (event.button === 0) setPressed({ id, from: path })
          }}
          onPointerUp={lift}
          onPointerCancel={lift}
          onClick={press(id, to)}
        >
          <span className="sx-tab-icon">
            <Icon {...ICON} />
            <span className="sx-tab-key"><Icon {...ICON} /></span>
          </span>
          {label}
        </a>
      ))}
    </nav>
  )
})
