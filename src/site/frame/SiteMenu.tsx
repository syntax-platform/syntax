import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Blocks, LogOut, Plus, Settings, Terminal } from 'lucide-react'
import { openLogViewer } from '../dev/logViewerControl'
import type { SiteAccount } from '../account'
import { useSlidingPill } from '../components/capsule/useSlidingPill'
import type { ColorModePreference } from '../theme/colorMode'
import { IconButton } from '../ui/action'
import { MenuGroupLabel, MenuItem, MenuPanel, MenuSeparator } from '../ui/menu'

/**
 * The site menu that sits beside the profile button. It holds the few things a
 * learner reaches for from anywhere: Settings, Extensions, adding a course, the
 * color mode, sounds, and Sema. Built on the shared ui/menu shell, ui/action
 * controls, and the shared Switch row so menu and Settings stay one family.
 */
export interface SiteMenuModel {
  colorMode: ColorModePreference
  onColorMode: (mode: ColorModePreference) => void
  soundOn: boolean
  onSound: (on: boolean) => void
  showSema: boolean
  onShowSema: (on: boolean) => void
  account?: SiteAccount | null
  /** Kept for callers; the Menu shows no Sign in (it lives on Profile, map 5). */
  onSignIn?: () => void
  onSignOut?: () => void
  /** A line under the account's name instead of its email (the demo says so here). */
  accountNote?: string
  /** The sign-out row's words ("Leave the demo" in the demo). */
  signOutLabel?: string
  /** Dev, Beta and local: a "Logs" row opens the log drawer (it no longer floats over the page). */
  showLogs?: boolean
}

export interface SiteMenuProps extends SiteMenuModel {
  onNavigate: (path: string) => void
  /** The current path, so the menu closes when the route changes. */
  path: string
  channelLabel?: string
  placement?: 'desk' | 'phone'
}

// Up and down stop once on each On/Off row (on its chosen word); left and
// right move between the words of a row.
const MENU_ITEM_SELECTOR =
  '[role="menuitem"]:not([disabled]), [role="menuitemradio"]:not([disabled]):not([data-roving="off"]), [role="menuitemcheckbox"]:not([disabled])'

const MODES: ReadonlyArray<{ id: ColorModePreference; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'Match device' },
]

const LINKS: ReadonlyArray<{ path: string; label: string; icon: ReactNode }> = [
  { path: '/settings', label: 'Settings', icon: <Settings size={16} strokeWidth={2} aria-hidden="true" /> },
  { path: '/settings/extensions', label: 'Extensions', icon: <Blocks size={16} strokeWidth={2} aria-hidden="true" /> },
  { path: '/add', label: 'Add courses', icon: <Plus size={16} strokeWidth={2} aria-hidden="true" /> },
]

function MenuModeSwitchRow({
  colorMode,
  onColorMode,
  labelledBy,
}: {
  colorMode: ColorModePreference
  onColorMode: (mode: ColorModePreference) => void
  labelledBy: string
}) {
  const capsuleRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const pill = useSlidingPill<ColorModePreference>(colorMode, [capsuleRef, trackRef])

  return (
    <div className="sx-site-menu-modes-wrap">
      <div
        ref={capsuleRef}
        className="sx-capsule sx-site-menu-modes"
        data-menu-choices="mode"
        role="group"
        aria-labelledby={labelledBy}
        data-ready={pill.ready ? 'true' : undefined}
      >
        <div ref={trackRef} className="sx-capsule-track sx-site-menu-modes-track">
          <span
            className="sx-capsule-pill"
            data-place="measured"
            aria-hidden="true"
            ref={pill.pillRef}
            style={pill.pillStyle}
          />
          {MODES.map(mode => {
            const active = colorMode === mode.id
            return (
              <button
                key={mode.id}
                ref={pill.register(mode.id)}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                data-menu-mode={mode.id}
                className="sx-capsule-item sx-site-menu-mode"
                onClick={() => onColorMode(mode.id)}
              >
                <span className="sx-capsule-label">{mode.label}</span>
              </button>
            )
          })}
        </div>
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
  account,
  onSignOut,
  accountNote,
  signOutLabel,
  showLogs = false,
  onNavigate,
  path,
  channelLabel,
  placement = 'desk',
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
    if (event.key === 'Tab') {
      close(false)
      return
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const current = document.activeElement as HTMLElement | null
      const group = current?.closest<HTMLElement>('[data-menu-choices]')
      if (!current || !group) return
      const modes = Array.from(group.querySelectorAll<HTMLElement>('[role="menuitemradio"]'))
      const index = modes.indexOf(current)
      if (index === -1 || modes.length < 2) return
      event.preventDefault()
      const nextIndex =
        event.key === 'ArrowRight'
          ? (index + 1) % modes.length
          : (index - 1 + modes.length) % modes.length
      modes[nextIndex]?.focus()
    }
  }

  const go = (to: string) => {
    close(false)
    onNavigate(to)
  }

  return (
    <div
      ref={wrapRef}
      className="sx-site-menu"
      data-placement={placement}
      data-testid="site-menu"
      onKeyDown={onWrapKeyDown}
    >
      <IconButton
        ref={triggerRef}
        className="sx-site-menu-trigger"
        aria-label="Menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        data-open={open || undefined}
        data-testid="site-menu-trigger"
        onClick={() => (open ? close(false) : openAt('first'))}
        onKeyDown={onTriggerKeyDown}
      >
        <span className="sx-pancake" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </IconButton>

      <MenuPanel
        open={open}
        onClose={close}
        ariaLabel="Menu"
        id={menuId}
        align="end"
        anchorRef={triggerRef}
        testId="site-menu-dropdown"
        className="sx-site-dropdown"
      >
        {LINKS.map(link => (
          <MenuItem
            key={link.path}
            icon={link.icon}
            onSelect={() => go(link.path)}
          >
            {link.label}
          </MenuItem>
        ))}

        {showLogs && (
          <MenuItem
            icon={<Terminal size={16} strokeWidth={2} aria-hidden="true" />}
            testId="site-menu-logs"
            onSelect={() => {
              close(false)
              openLogViewer()
            }}
          >
            Logs
          </MenuItem>
        )}

        <MenuSeparator />

        <div id={`${menuId}-mode`}>
          <MenuGroupLabel>Appearance</MenuGroupLabel>
        </div>
        <MenuModeSwitchRow
          colorMode={colorMode}
          onColorMode={onColorMode}
          labelledBy={`${menuId}-mode`}
        />

        <MenuSwitch label="Sounds" checked={soundOn} onChange={onSound} testId="site-menu-sound" />
        <MenuSwitch label="Show Sema" checked={showSema} onChange={onShowSema} testId="site-menu-sema" />

        {account && (
          <>
            <MenuSeparator />
              <>
                <button
                  type="button"
                  role="menuitem"
                  data-testid="site-menu-account"
                  className="sx-menu-item sx-site-menu-account"
                  onClick={() => go('/profile')}
                >
                  <span className="sx-site-menu-avatar" aria-hidden="true">
                    {account.avatarUrl ? (
                      <img src={account.avatarUrl} alt="" className="sx-site-menu-avatar-img" />
                    ) : (
                      <span>{account.displayName.trim().charAt(0).toUpperCase() || 'U'}</span>
                    )}
                  </span>
                  <span className="sx-site-menu-account-copy">
                    <span className="sx-site-menu-account-name">{account.displayName}</span>
                    {(accountNote ?? account.email) && (
                      <span className="sx-site-menu-account-email" data-testid="site-menu-account-note">
                        {accountNote ?? account.email}
                      </span>
                    )}
                  </span>
                </button>
                {onSignOut && (
                  <MenuItem
                    icon={<LogOut size={16} strokeWidth={2} aria-hidden="true" />}
                    testId="site-menu-sign-out"
                    onSelect={() => {
                      close(false)
                      onSignOut()
                    }}
                  >
                    {signOutLabel ?? 'Sign out'}
                  </MenuItem>
                )}
              </>
          </>
        )}

        {channelLabel && <p className="sx-site-menu-foot">{channelLabel}</p>}
      </MenuPanel>
    </div>
  )
}

/**
 * Sounds and Show Sema: the same On/Off control as Settings (the outlined
 * capsule with the raised pill), not a coloured toggle (rule 1).
 */
function MenuSwitch({
  label,
  checked,
  onChange,
  testId,
}: {
  label: string
  checked: boolean
  onChange: (next: boolean) => void
  testId: string
}) {
  const labelId = useId()
  const capsuleRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const value = checked ? 'on' : 'off'
  const pill = useSlidingPill<'on' | 'off'>(value, [capsuleRef, trackRef])
  const choices = [
    { id: 'on' as const, label: 'On' },
    { id: 'off' as const, label: 'Off' },
  ]

  return (
    <div className="sx-site-menu-switch-row" data-testid={testId}>
      <span id={labelId} className="sx-menu-item-label">
        {label}
      </span>
      <div
        ref={capsuleRef}
        className="sx-capsule sx-site-menu-onoff"
        role="group"
        aria-labelledby={labelId}
        data-menu-choices={testId}
        data-ready={pill.ready ? 'true' : undefined}
      >
        <div ref={trackRef} className="sx-capsule-track">
          <span
            className="sx-capsule-pill"
            data-place="measured"
            aria-hidden="true"
            ref={pill.pillRef}
            style={pill.pillStyle}
          />
          {choices.map(choice => {
            const active = value === choice.id
            return (
              <button
                key={choice.id}
                ref={pill.register(choice.id)}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                aria-label={`${label} ${choice.label}`}
                data-roving={active ? undefined : 'off'}
                data-testid={`${testId}-${choice.id}`}
                tabIndex={active ? 0 : -1}
                className="sx-capsule-item sx-site-menu-onoff-item"
                onClick={() => {
                  if (!active) onChange(choice.id === 'on')
                }}
              >
                <span className="sx-capsule-label">{choice.label}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
