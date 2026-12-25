import { useId, useRef } from 'react'
import { BookOpen, Bug, Layers, Newspaper, Plus, Settings, Terminal, type LucideIcon } from 'lucide-react'
import { setDevStatesMenuOpen } from '../core/dev/devStatesMenu'
import { openLogViewer } from '../core/dev/logViewerControl'
import { routePreloadProps } from '../frame/routePreload'
import type { ColorModePreference } from '../core/theme/colorMode'
import { IconButton } from '../ui/action'
import { MenuItem, MenuPanel } from '../ui/menu'
import { quietFocus } from '../ui/quietFocus'
import { hideAtEnd, showAtEnd, useAtEnd } from './barEnd'
import { QuickSettings } from './QuickSettings'
import './barPanel.css'

const PLACES: ReadonlyArray<{ path: string; label: string; icon: LucideIcon }> = [
  { path: '/whats-new', label: "What's New", icon: Newspaper },
  { path: '/settings/courses', label: 'Your Courses', icon: BookOpen },
  { path: '/add', label: 'Add Tools or Files', icon: Plus },
  { path: '/settings', label: 'All Settings', icon: Settings },
]
const ICON = { size: 18, strokeWidth: 1.9, 'aria-hidden': true } as const

export interface ShellMenuModel {
  colorMode: ColorModePreference
  onColorMode: (mode: ColorModePreference) => void
  soundOn: boolean
  onSound: (on: boolean) => void
  /** Dev and Beta: the log drawer. */
  showLogs?: boolean
  /** Dev: the States panel. */
  showStates?: boolean
}

type Then = (act: () => void) => () => void

/** What only a builder sees at the foot of a menu. */
export function BuilderTools({ menu, then }: { menu: ShellMenuModel; then: Then }) {
  return (
    <>
      {import.meta.env.VITE_SYNTAX_CHANNEL === 'dev' && <MenuItem icon={<Bug {...ICON} />} onSelect={then(() => window.dispatchEvent(new Event('syntax-report')))}>Report</MenuItem>}
      {menu.showStates && <MenuItem icon={<Layers {...ICON} />} testId="site-menu-states" onSelect={then(() => setDevStatesMenuOpen(true))}>States</MenuItem>}
      {menu.showLogs && <MenuItem icon={<Terminal {...ICON} />} testId="site-menu-logs" onSelect={then(openLogViewer)}>Logs</MenuItem>}
    </>
  )
}

/**
 * A computer's menu, on the bar's own ground (barPanel.css): the places nothing else on the screen leads to, and the
 * settings changed most.
 */
export function ShellMenu({ menu, onNavigate }: {
  menu: ShellMenuModel
  onNavigate: (path: string) => void
}) {
  const open = useAtEnd('menu')
  const button = useRef<HTMLButtonElement>(null)
  const id = useId()
  const then: Then = act => () => {
    hideAtEnd('menu')
    act()
  }
  return (
    <>
      <IconButton
        ref={button}
        className="sx-site-menu-trigger"
        data-line=""
        aria-label="Menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        data-open={open || undefined}
        data-testid="site-menu-trigger"
        onClick={() => (open ? hideAtEnd('menu') : showAtEnd('menu'))}
      >
        <span className="sx-pancake" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </IconButton>
      <MenuPanel
        open={open}
        onClose={back => {
          hideAtEnd('menu')
          if (back) quietFocus(button.current)
        }}
        ariaLabel="Menu"
        id={id}
        initialFocus="panel"
        anchorRef={button}
        testId="shell-menu"
        className="sx-bar-panel"
        drops
      >
        <QuickSettings menu={menu} />
        <div className="sx-bar-keys is-list">
          {PLACES.map(place => (
            <MenuItem key={place.path} icon={<place.icon {...ICON} />} testId={`shell-menu-${place.path.split('/').pop()}`} onSelect={then(() => onNavigate(place.path))} {...routePreloadProps(place.path)}>
              {place.label}
            </MenuItem>
          ))}
        </div>
        {(menu.showStates || menu.showLogs) && <div className="sx-bar-foot"><BuilderTools menu={menu} then={then} /></div>}
      </MenuPanel>
    </>
  )
}
