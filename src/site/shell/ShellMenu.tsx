import { BookOpen, Bug, ChevronRight, Layers, Newspaper, Plus, Settings, Terminal, type LucideIcon } from 'lucide-react'
import { setDevStatesMenuOpen } from '../core/dev/devStatesMenu'
import { openLogViewer } from '../core/dev/logViewerControl'
import { routePreloadProps } from '../frame/routePreload'
import type { ColorModePreference } from '../core/theme/colorMode'
import { ThemeChoice } from '../core/theme/ThemeChoice'
import { IconButton, Switch } from '../ui/action'
import { Sheet } from '../ui/sheet'
import { hideAtEnd, showAtEnd, useAtEnd } from './barEnd'
import './shellMenu.css'

const PLACES: ReadonlyArray<{ path: string; label: string; icon: LucideIcon }> = [
  { path: '/whats-new', label: "What's New", icon: Newspaper },
  { path: '/settings/courses', label: 'Your Courses', icon: BookOpen },
  { path: '/add', label: 'Add Tools or Files', icon: Plus },
]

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

/**
 * The full-screen Syntax's one menu: the places nothing else on the screen leads to, and under them the settings changed
 * most, with the way to all of them. It slides out from the right and the screen behind moves over for it (shell.css).
 */
export function ShellMenu({ menu, onNavigate }: {
  menu: ShellMenuModel
  onNavigate: (path: string) => void
}) {
  const open = useAtEnd('menu')
  const close = () => hideAtEnd('menu')
  const then = (act: () => void) => () => {
    close()
    act()
  }
  return (
    <>
      <IconButton
        className="sx-site-menu-trigger"
        data-mark-item=""
        aria-label="Menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-open={open || undefined}
        data-testid="site-menu-trigger"
        onClick={() => (open ? close() : showAtEnd('menu'))}
      >
        <span className="sx-pancake" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </IconButton>
      <Sheet open={open} onClose={close} title="Menu" width="side" testId="shell-menu">
        <div className="sx-sm">
          <nav className="sx-sm-part" aria-label="Menu">
            {PLACES.map(place => (
              <button
                key={place.path}
                type="button"
                className="sx-sm-item"
                data-testid={`shell-menu-${place.path.split('/').pop()}`}
                {...routePreloadProps(place.path)}
                onClick={then(() => onNavigate(place.path))}
              >
                <place.icon size={20} strokeWidth={1.9} aria-hidden="true" />
                {place.label}
              </button>
            ))}
          </nav>

          <section className="sx-sm-part" aria-label="Quick Settings">
            <h3 className="sx-sm-title">Quick Settings</h3>
            <div className="sx-sm-choice">
              <span className="sx-sm-label">Theme</span>
              <ThemeChoice wide value={menu.colorMode} onChange={menu.onColorMode} testId="quick-theme" />
            </div>
            <div className="sx-sm-row">
              <span>Sounds</span>
              <Switch checked={menu.soundOn} onCheckedChange={menu.onSound} ariaLabel="Sounds" data-testid="quick-sound" />
            </div>
            <button
              type="button"
              className="sx-sm-item is-all"
              data-testid="quick-all-settings"
              {...routePreloadProps('/settings')}
              onClick={then(() => onNavigate('/settings'))}
            >
              <Settings size={20} strokeWidth={1.9} aria-hidden="true" />
              All Settings
              <ChevronRight size={18} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </section>

          {(menu.showStates || menu.showLogs) && (
            <div className="sx-sm-part sx-sm-tools">
              {import.meta.env.VITE_SYNTAX_CHANNEL === 'dev' && (
                <button type="button" onClick={then(() => window.dispatchEvent(new Event('syntax-report')))}>
                  <Bug size={16} strokeWidth={1.9} aria-hidden="true" />
                  Report
                </button>
              )}
              {menu.showStates && (
                <button type="button" data-testid="site-menu-states" onClick={then(() => setDevStatesMenuOpen(true))}>
                  <Layers size={16} strokeWidth={1.9} aria-hidden="true" />
                  States
                </button>
              )}
              {menu.showLogs && (
                <button type="button" data-testid="site-menu-logs" onClick={then(openLogViewer)}>
                  <Terminal size={16} strokeWidth={1.9} aria-hidden="true" />
                  Logs
                </button>
              )}
            </div>
          )}
        </div>
      </Sheet>
    </>
  )
}
