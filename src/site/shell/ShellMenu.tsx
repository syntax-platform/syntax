import { memo, type ReactNode } from 'react'
import { BookOpen, Bug, ChevronRight, Layers, Newspaper, NotebookPen, Plus, Settings, Terminal, type LucideIcon } from 'lucide-react'
import { hasPart } from '../core/channel'
import { setDevStatesMenuOpen } from '../core/dev/devStatesMenu'
import { openLogViewer } from '../core/dev/logViewerControl'
import { useLab } from '../core/labs'
import { routePreloadProps } from '../frame/routePreload'
import type { ColorModePreference } from '../core/theme/colorMode'
import { ThemeChoice } from '../core/theme/ThemeChoice'
import { IconButton, Switch } from '../ui/action'
import { hideAtEnd, showAtEnd, useAtEnd } from './barEnd'
import './shellMenu.css'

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

/** Closes the panel, then does it. */
export const andClose = (act: () => void) => () => {
  showAtEnd(null)
  act()
}

export type Navigate = (path: string) => void

export function MenuPlace({ path, icon: Icon, testId, onNavigate, all = false, children }: {
  path: string
  icon: LucideIcon
  testId: string
  onNavigate: Navigate
  /** The way to all of what stands over it. */
  all?: boolean
  children: ReactNode
}) {
  return (
    <button type="button" className={`sx-sm-item${all ? ' is-all' : ''}`} data-testid={testId} {...routePreloadProps(path)} onClick={andClose(() => onNavigate(path))}>
      <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
      {children}
      {all && <ChevronRight size={18} strokeWidth={2.2} aria-hidden="true" />}
    </button>
  )
}

/** The way to the paper for a teacher's own questions, while that is switched on in Labs. */
export function AssignmentsPlace({ onNavigate }: { onNavigate: Navigate }) {
  return useLab('assignments') ? <MenuPlace path="/assignments" icon={NotebookPen} testId="menu-assignments" onNavigate={onNavigate}>Assignments</MenuPlace> : null
}

/** The settings changed most, with the way to all of them. */
export function QuickSettings({ menu, onNavigate }: { menu: ShellMenuModel; onNavigate: Navigate }) {
  return (
    <section className="sx-sm-part" aria-label="Quick Settings" data-testid="quick-settings">
      <h3 className="sx-sm-title">Quick Settings</h3>
      <div className="sx-sm-choice">
        <span className="sx-sm-label">Theme</span>
        <ThemeChoice wide value={menu.colorMode} onChange={menu.onColorMode} testId="quick-theme" />
      </div>
      <label className="sx-sm-row">
        <span className="sx-sm-label">Sounds</span>
        <Switch checked={menu.soundOn} onCheckedChange={menu.onSound} ariaLabel="Sounds" data-testid="quick-sound" />
      </label>
      <MenuPlace path="/settings" icon={Settings} testId="quick-all-settings" onNavigate={onNavigate} all>All Settings</MenuPlace>
    </section>
  )
}

/** What only a builder sees, at the foot. */
export function BuilderTools({ menu }: { menu: ShellMenuModel }) {
  if (!menu.showStates && !menu.showLogs) return null
  const tool = (label: string, Icon: LucideIcon, act: () => void, testId?: string) => (
    <button type="button" data-testid={testId} onClick={andClose(act)}>
      <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
      {label}
    </button>
  )
  return (
    <div className="sx-sm-part sx-sm-tools">
      {hasPart('reportButton') && tool('Report', Bug, () => window.dispatchEvent(new Event('syntax-report')))}
      {menu.showStates && tool('States', Layers, () => setDevStatesMenuOpen(true), 'site-menu-states')}
      {menu.showLogs && tool('Logs', Terminal, openLogViewer, 'site-menu-logs')}
    </div>
  )
}

/** A computer's menu: the places nothing else on the screen leads to, and under them the settings changed most. */
export const MenuParts = memo(function MenuParts({ menu, onNavigate }: { menu: ShellMenuModel; onNavigate: Navigate }) {
  return (
    <>
      <nav className="sx-sm-part" aria-label="Menu">
        <AssignmentsPlace onNavigate={onNavigate} />
        <MenuPlace path="/whats-new" icon={Newspaper} testId="shell-menu-whats-new" onNavigate={onNavigate}>What's New</MenuPlace>
        <MenuPlace path="/settings/courses" icon={BookOpen} testId="shell-menu-courses" onNavigate={onNavigate}>Your Courses</MenuPlace>
        <MenuPlace path="/add" icon={Plus} testId="shell-menu-add" onNavigate={onNavigate}>Add a Course</MenuPlace>
      </nav>
      <QuickSettings menu={menu} onNavigate={onNavigate} />
      <BuilderTools menu={menu} />
    </>
  )
})

export function MenuButton() {
  const open = useAtEnd('menu')
  return (
    <IconButton
      className="sx-site-menu-trigger"
      data-line=""
      aria-label="Menu"
      aria-haspopup="dialog"
      aria-expanded={open}
      data-open={open || undefined}
      data-testid="site-menu-trigger"
      onClick={() => (open ? hideAtEnd('menu') : showAtEnd('menu'))}
    >
      <span className="sx-pancake" aria-hidden="true">
        <span className="sx-pancake-top" />
        <span className="sx-pancake-middle" />
        <span className="sx-pancake-foot" />
      </span>
    </IconButton>
  )
}
