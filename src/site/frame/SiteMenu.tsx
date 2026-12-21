import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import {
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  Bug,
  Compass,
  HouseCog,
  Layers,
  LogOut,
  Newspaper,
  PenLine,
  Plus,
  Settings,
  Smile,
  SunMoon,
  Terminal,
  User,
  Volume2,
  type LucideIcon,
} from 'lucide-react'
import { openLogViewer } from '../core/dev/logViewerControl'
import { setDevStatesMenuOpen } from '../core/dev/devStatesMenu'
import { useSlidingPill } from '../components/capsule/useSlidingPill'
import type { ColorModePreference } from '../core/theme/colorMode'
import { IconButton } from '../ui/action'
import { MenuItem, MenuPanel, MenuSeparator } from '../ui/menu'
import { AI_CHOICES } from '../create/ai'
import { openCreate } from '../create/createSheetState'
import { SEMA_ON } from '../semaSwitch'
import { InitialPicture } from '../profile/InitialPicture'
import { setHomeEditing } from '../home/homeEditing'
import { COMMUNITY_TAB, COMMUNITY_URL, openSite } from '../core/addresses'
import { routePreloadProps } from './routePreload'
import type { PlayerSide } from '../settings/settingsModel'

/**
 * The site menu that sits beside the profile button (plan/design/profile-menu.md). One plain list: every row is a sign
 * and a word, every sign and every word on one line down the menu, and each group on its own rounded plate: where to go, what
 * is yours to manage, and how Syntax looks and sounds. Home and Library are not here, since the tabs are always in view.
 * The same on a desk and, larger, on a phone. Built on the shared ui/menu shell and ui/action controls.
 */
export interface SiteMenuModel {
  colorMode: ColorModePreference
  onColorMode: (mode: ColorModePreference) => void
  soundOn: boolean
  onSound: (on: boolean) => void
  showSema: boolean
  onShowSema: (on: boolean) => void
  /** Who is learning: the first row on a phone, where the profile button opens the page and not a dropdown. */
  person?: { name: string; line: string; avatarUrl: string | null } | null
  /** Dev, Beta and local: a "Logs" row opens the log drawer (it no longer floats over the page). */
  showLogs?: boolean
  /** Dev and local: a "States" row opens the States panel. */
  showStates?: boolean
  /** The Library's course player: which side the player is on. Without it there is no row. */
  playerSide?: PlayerSide
  onPlayerSide?: (side: PlayerSide) => void
  /** Sign Out: the last row on a phone, where this menu is also the profile menu. */
  onSignOut?: () => void
}

export interface SiteMenuProps extends SiteMenuModel {
  onNavigate: (path: string) => void
  /** The current path, so the menu closes when the route changes. */
  path: string
  channelLabel?: string
  placement?: 'desk' | 'phone'
  /** Slides out from the right edge and holds everything: places, quick settings and the way into Settings. */
  slideOut?: boolean
  /**
   * On a phone the menu opens from your picture, and is your profile menu too: the button shows `face`
   * (your picture) instead of three lines. `active` rings it while you are on Profile.
   */
  face?: { content: ReactNode; label: string; active: boolean }
}

// Up and down stop once on each On/Off row (on its chosen word); left and
// right move between the words of a row.
const MENU_ITEM_SELECTOR =
  '[role="menuitem"]:not([disabled]), [role="menuitemradio"]:not([disabled]):not([data-roving="off"]), [role="menuitemcheckbox"]:not([disabled])'

const MODES: ReadonlyArray<{ id: ColorModePreference; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'Auto' },
]

const SIDES: ReadonlyArray<{ id: PlayerSide; label: string }> = [
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
]

/** Settings is in neither: on a desk it is in the profile menu, on a phone it has its own button in the bar. */
const MANAGE: ReadonlyArray<{ path: string; label: string; icon: LucideIcon }> = [
  { path: '/settings/courses', label: 'Your Courses', icon: BookOpen },
  { path: '/add', label: 'Add Tools or Files', icon: Plus },
]

const ICON = { size: 18, strokeWidth: 1.9, 'aria-hidden': true } as const

function MenuChoiceRow<T extends string>({
  choices,
  value,
  onChoose,
  labelledBy,
}: {
  choices: ReadonlyArray<{ id: T; label: string }>
  value: T
  onChoose: (next: T) => void
  labelledBy: string
}) {
  const capsuleRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const pill = useSlidingPill<T>(value, [capsuleRef, trackRef])

  return (
    <div
      ref={capsuleRef}
      className="sx-capsule sx-site-menu-modes"
      data-menu-choices="mode"
      role="group"
      aria-labelledby={labelledBy}
      data-ready={pill.ready ? 'true' : undefined}
    >
      <div ref={trackRef} className="sx-capsule-track sx-site-menu-modes-track">
        <span className="sx-capsule-pill" data-place="measured" aria-hidden="true" ref={pill.pillRef} style={pill.pillStyle} />
        {choices.map(choice => (
          <button
            key={choice.id}
            ref={pill.register(choice.id)}
            type="button"
            role="menuitemradio"
            aria-checked={value === choice.id}
            data-menu-mode={choice.id}
            className="sx-capsule-item sx-site-menu-mode"
            onClick={() => onChoose(choice.id)}
          >
            <span className="sx-capsule-label">{choice.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function SiteMenu({
  colorMode,
  onColorMode,
  soundOn,
  onSound,
  showSema,
  onShowSema,
  person,
  showLogs = false,
  showStates = false,
  onSignOut,
  onNavigate,
  path,
  channelLabel,
  placement = 'desk',
  slideOut = false,
  playerSide,
  onPlayerSide,
  face,
}: SiteMenuProps) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  const close = useCallback((returnFocus = false) => {
    setOpen(false)
    if (returnFocus) requestAnimationFrame(() => triggerRef.current?.focus())
  }, [])

  // A route change (from the menu or anywhere else) closes it.
  useEffect(() => {
    setOpen(false)
  }, [path])

  const focusAt = useCallback((index: number) => {
    const list = Array.from(wrapRef.current?.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR) ?? [])
    if (list.length === 0) return
    const next = list[(index + list.length) % list.length]
    next?.focus()
  }, [])

  const openAt = useCallback(
    (where: 'first' | 'last') => {
      setOpen(true)
      requestAnimationFrame(() => focusAt(where === 'first' ? 0 : -1))
    },
    [focusAt],
  )

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      openAt('first')
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      openAt('last')
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      close(true)
    }
  }

  const onWrapKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!open) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const current = document.activeElement as HTMLElement | null
      const group = current?.closest<HTMLElement>('[data-menu-choices]')
      if (!current || !group) return
      const modes = Array.from(group.querySelectorAll<HTMLElement>('[role="menuitemradio"]'))
      const index = modes.indexOf(current)
      if (index === -1 || modes.length < 2) return
      event.preventDefault()
      const nextIndex =
        event.key === 'ArrowRight' ? (index + 1) % modes.length : (index - 1 + modes.length) % modes.length
      const next = modes[nextIndex]
      next?.focus()
      // Arrow keys choose the word, the same as a press. Focus alone left the
      // old word selected and the pill behind.
      next?.click()
    }
  }

  const go = (to: string) => {
    close(false)
    if (to.startsWith('/')) onNavigate(to)
    else openSite(to, COMMUNITY_TAB)
  }

  return (
    <div
      ref={wrapRef}
      className="sx-site-menu"
      data-placement={placement}
      data-testid="site-menu"
      onKeyDown={onWrapKeyDown}
    >
      {face ? (
        <button
          ref={triggerRef}
          type="button"
          className="sx-profile-btn sx-phone-profile-btn"
          aria-label={face.label}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          data-open={open || undefined}
          data-active={face.active || undefined}
          data-testid="phone-profile-button"
          onClick={() => (open ? close(true) : openAt('first'))}
          onKeyDown={onTriggerKeyDown}
        >
          {face.content}
        </button>
      ) : (
        <IconButton
          ref={triggerRef}
          className="sx-site-menu-trigger"
          aria-label="Menu"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          data-open={open || undefined}
          data-testid="site-menu-trigger"
          onClick={() => (open ? close(true) : openAt('first'))}
          onKeyDown={onTriggerKeyDown}
        >
          <span className="sx-pancake" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </IconButton>
      )}

      <MenuPanel
        open={open}
        onClose={close}
        ariaLabel="Menu"
        id={menuId}
        align="end"
        slideOut={slideOut}
        anchorRef={triggerRef}
        testId="site-menu-dropdown"
        className="sx-site-dropdown"
      >
        {placement === 'phone' && !person && (
          <MenuItem
            icon={<User {...ICON} />}
            testId="site-menu-sign-in"
            onSelect={() => go('/profile')}
            {...routePreloadProps('/profile')}
          >
            Sign In
          </MenuItem>
        )}
        {placement === 'phone' && person && (
          <div className="sx-site-menu-group">
            <button
              type="button"
              role="menuitem"
              className="sx-menu-item sx-site-menu-person"
              data-testid="site-menu-person"
              onClick={() => go('/profile')}
              {...routePreloadProps('/profile')}
            >
              <span className="sx-site-menu-face" aria-hidden="true">
                {person.avatarUrl ? (
                  <img src={person.avatarUrl} alt="" />
                ) : (
                  <InitialPicture name={person.name} />
                )}
              </span>
              <span className="sx-menu-item-label">
                <b>{person.name}</b>
                <small>{person.line}</small>
              </span>
            </button>
          </div>
        )}
        {placement === 'phone' && person && <MenuSeparator />}
        <div className="sx-site-menu-group">
          {/* On a desk Create is in the bar; on a phone it is the first row, with the AIs it works with. */}
          {(placement === 'phone' || slideOut) && (
            <MenuItem
              icon={<PenLine {...ICON} />}
              hint={
                <span className="sx-site-menu-ais">
                  {AI_CHOICES.map(choice => (
                    <img key={choice.id} src={choice.mark} alt="" width={18} height={18} draggable={false} />
                  ))}
                </span>
              }
              testId="menu-create"
              {...routePreloadProps('/create')}
              onSelect={() => {
                // Closing Create gives focus back to what had it, and this row will be gone by then.
                triggerRef.current?.focus()
                close(false)
                openCreate('menu')
              }}
            >
              Create
            </MenuItem>
          )}
          {/* Community is a website of its own, opened in its own tab. */}
          {slideOut ? (
            <MenuItem
              icon={<Compass {...ICON} />}
              testId="site-menu-community"
              onSelect={() => go('/settings/community')}
              {...routePreloadProps('/settings/community')}
            >
              Community
            </MenuItem>
          ) : (
            <MenuItem icon={<Compass {...ICON} />} hint={<ArrowUpRight {...ICON} />} onSelect={() => go(COMMUNITY_URL)}>
              Community
            </MenuItem>
          )}
          <MenuItem
            icon={<Newspaper {...ICON} />}
            testId="site-menu-whats-new"
            onSelect={() => go('/whats-new')}
            {...routePreloadProps('/whats-new')}
          >
            What's New
          </MenuItem>
        </div>

        <MenuSeparator />

        <div className="sx-site-menu-group">
          {MANAGE.map(place => (
            <MenuItem
              key={place.path}
              icon={<place.icon {...ICON} />}
              onSelect={() => go(place.path)}
              {...routePreloadProps(place.path)}
            >
              {place.label}
            </MenuItem>
          ))}
          {!slideOut && <MenuItem
            icon={<HouseCog {...ICON} />}
            testId="site-menu-edit-home"
            onSelect={() => {
              go('/')
              setHomeEditing(true, 'menu')
            }}
          >
            Edit Home
          </MenuItem>}
          {slideOut && (
            <MenuItem
              icon={<Settings {...ICON} />}
              testId="site-menu-settings"
              onSelect={() => go('/settings')}
              {...routePreloadProps('/settings')}
            >
              All Settings
            </MenuItem>
          )}
        </div>

        <MenuSeparator />

        <div className="sx-site-menu-prefs">
          <div className="sx-site-menu-switch-row">
            <span className="sx-menu-item-icon" aria-hidden="true">
              <SunMoon {...ICON} />
            </span>
            <span id={`${menuId}-mode`} className="sx-menu-item-label">
              Theme
            </span>
            <MenuChoiceRow choices={MODES} value={colorMode} onChoose={onColorMode} labelledBy={`${menuId}-mode`} />
          </div>
          {playerSide && onPlayerSide && (
            <div className="sx-site-menu-switch-row">
              <span className="sx-menu-item-icon" aria-hidden="true">
                <ArrowLeftRight {...ICON} />
              </span>
              <span id={`${menuId}-side`} className="sx-menu-item-label">
                Player Side
              </span>
              <MenuChoiceRow choices={SIDES} value={playerSide} onChoose={onPlayerSide} labelledBy={`${menuId}-side`} />
            </div>
          )}
          <MenuSwitch icon={Volume2} label="Sounds" checked={soundOn} onChange={onSound} testId="site-menu-sound" />
          {SEMA_ON && <MenuSwitch icon={Smile} label="Show Sema" checked={showSema} onChange={onShowSema} testId="site-menu-sema" />}
        </div>

        {placement === 'phone' && onSignOut && (
          <>
            <MenuSeparator />
            <div className="sx-site-menu-group">
              <MenuItem
                icon={<LogOut {...ICON} />}
                testId="site-menu-leave"
                onSelect={() => {
                  close(false)
                  onSignOut()
                }}
              >
                Sign Out
              </MenuItem>
            </div>
          </>
        )}

        {(showStates || showLogs) && (
          <>
            <MenuSeparator />
            <div className="sx-site-menu-group is-tools">
              {import.meta.env.VITE_SYNTAX_CHANNEL === 'dev' && (
                <MenuItem
                  icon={<Bug {...ICON} />}
                  onSelect={() => {
                    close(false)
                    window.dispatchEvent(new Event('syntax-report'))
                  }}
                >
                  Report a Problem
                </MenuItem>
              )}
              {showStates && (
                <MenuItem
                  icon={<Layers {...ICON} />}
                  testId="site-menu-states"
                  onSelect={() => {
                    close(false)
                    setDevStatesMenuOpen(true)
                  }}
                >
                  States
                </MenuItem>
              )}
              {showLogs && (
                <MenuItem
                  icon={<Terminal {...ICON} />}
                  testId="site-menu-logs"
                  onSelect={() => {
                    close(false)
                    openLogViewer()
                  }}
                >
                  Logs
                </MenuItem>
              )}
            </div>
          </>
        )}

        {channelLabel && <p className="sx-site-menu-foot">{channelLabel}</p>}
      </MenuPanel>
    </div>
  )
}

/**
 * Sounds and Show Sema: the whole row is one press, and its switch is the one Settings uses (ui/action Switch), drawn
 * here as part of the row so the row, not the switch, is the menu's item.
 */
function MenuSwitch({
  icon: Icon,
  label,
  checked,
  onChange,
  testId,
}: {
  icon: LucideIcon
  label: string
  checked: boolean
  onChange: (next: boolean) => void
  testId: string
}) {
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked}
      className="sx-menu-item sx-site-menu-switch-row"
      data-testid={testId}
      onClick={() => onChange(!checked)}
    >
      <span className="sx-menu-item-icon" aria-hidden="true">
        <Icon {...ICON} />
      </span>
      <span className="sx-menu-item-label">{label}</span>
      <span className="sx-switch" data-on={checked || undefined} aria-hidden="true">
        <span className="sx-switch-thumb" />
      </span>
    </button>
  )
}
