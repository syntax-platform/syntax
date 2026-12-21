import { useId, type ReactNode } from 'react'
import { BookOpen, Bug, ChevronRight, Layers, Newspaper, Plus, Settings, Terminal, type LucideIcon } from 'lucide-react'
import { setDevStatesMenuOpen } from '../core/dev/devStatesMenu'
import { openLogViewer } from '../core/dev/logViewerControl'
import { routePreloadProps } from '../frame/routePreload'
import type { SiteMenuModel } from '../frame/SiteMenu'
import { IconButton, Switch } from '../ui/action'
import { Sheet } from '../ui/sheet'
import { Tab, Tabs } from '../ui/tabs'
import './shellMenu.css'

const PLACES: ReadonlyArray<{ path: string; label: string; icon: LucideIcon }> = [
  { path: '/whats-new', label: "What's New", icon: Newspaper },
  { path: '/settings/courses', label: 'Your Courses', icon: BookOpen },
  { path: '/add', label: 'Add Tools or Files', icon: Plus },
]
const THEMES = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'Auto' },
] as const
const SIDES = [
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
] as const

/** One segmented choice row using Syntax's gliding pill tabs, with each option's custom picture beside its name. */
function PictureTabs<T extends string>({ title, name, choices, value, onChoose, draw }: {
  title: string
  name: string
  choices: ReadonlyArray<{ id: T; label: string }>
  value: T
  onChoose: (next: T) => void
  draw: (id: T) => ReactNode
}) {
  const headingId = useId()
  return (
    <div className="sx-sm-choice">
      <span id={headingId} className="sx-sm-label">{title}</span>
      <Tabs active={value} className="sx-capsule sx-sm-tabs" role="group" aria-labelledby={headingId}>
        <div className="sx-capsule-track sx-sm-tabs-track">
          {choices.map(choice => (
            <Tab
              key={choice.id}
              value={choice.id}
              onPick={() => onChoose(choice.id)}
              className="sx-capsule-item sx-sm-tab"
              data-testid={`quick-${name}-${choice.id}`}
            >
              <span className="sx-capsule-label sx-sm-tab-face">
                {draw(choice.id)}
                <span>{choice.label}</span>
              </span>
            </Tab>
          ))}
        </div>
      </Tabs>
    </div>
  )
}

/**
 * The full-screen Syntax's one menu: the places nothing else on the screen leads to, and under them the settings changed
 * most, with the way to all of them. It slides out from the right and the screen behind moves over for it (shell.css).
 */
export function ShellMenu({ menu, open, onOpen, onNavigate }: {
  menu: SiteMenuModel
  open: boolean
  onOpen: (open: boolean) => void
  onNavigate: (path: string) => void
}) {
  const then = (act: () => void) => () => {
    onOpen(false)
    act()
  }
  return (
    <>
      <IconButton
        className="sx-site-menu-trigger"
        aria-label="Menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-open={open || undefined}
        data-testid="site-menu-trigger"
        onClick={() => onOpen(!open)}
      >
        <span className="sx-pancake" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </IconButton>
      <Sheet open={open} onClose={() => onOpen(false)} title="Menu" width="side" testId="shell-menu">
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
            <PictureTabs
              title="Theme"
              name="theme"
              choices={THEMES}
              value={menu.colorMode}
              onChoose={menu.onColorMode}
              draw={id => <span className="sx-sm-sky" data-sky={id} aria-hidden="true"><i /></span>}
            />
            {menu.playerSide && menu.onPlayerSide && (
              <PictureTabs
                title="Library Player"
                name="side"
                choices={SIDES}
                value={menu.playerSide}
                onChoose={menu.onPlayerSide}
                draw={id => <span className="sx-sm-screen" data-side={id} aria-hidden="true"><i /><i /><i /><b /></span>}
              />
            )}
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
