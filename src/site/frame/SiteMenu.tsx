import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Blocks, LogIn, LogOut, Monitor, Moon, Plus, Settings, Sun } from 'lucide-react'
import type { SiteAccount } from '../account'
import type { ColorModePreference } from '../theme/colorMode'

/**
 * The site menu that sits beside the profile button. It holds the few things a
 * learner reaches for from anywhere: Settings, Extensions, adding a course, the
 * color mode, sounds, and Sema. Built the same way as the Library order menu:
 * one roving focus list, Escape and outside clicks close it, and the trigger
 * gets focus back.
 */
export interface SiteMenuModel {
  colorMode: ColorModePreference
  onColorMode: (mode: ColorModePreference) => void
  soundOn: boolean
  onSound: (on: boolean) => void
  showSema: boolean
  onShowSema: (on: boolean) => void
  account?: SiteAccount | null
  onSignIn?: () => void
  onSignOut?: () => void
}

export interface SiteMenuProps extends SiteMenuModel {
  onNavigate: (path: string) => void
  /** The current path, so the menu closes when the route changes. */
  path: string
  channelLabel?: string
  placement?: 'desk' | 'phone'
}

const MODES: ReadonlyArray<{ id: ColorModePreference; label: string; icon: ReactNode }> = [
  { id: 'light', label: 'Light', icon: <Sun size={15} strokeWidth={2} aria-hidden="true" /> },
  { id: 'dark', label: 'Dark', icon: <Moon size={15} strokeWidth={2} aria-hidden="true" /> },
  { id: 'system', label: 'Auto', icon: <Monitor size={15} strokeWidth={2} aria-hidden="true" /> },
]

const LINKS = [
  { path: '/settings', label: 'Settings', icon: <Settings size={16} strokeWidth={2} aria-hidden="true" /> },
  { path: '/settings/extensions', label: 'Extensions', icon: <Blocks size={16} strokeWidth={2} aria-hidden="true" /> },
  { path: '/add', label: 'Add courses', icon: <Plus size={16} strokeWidth={2.2} aria-hidden="true" /> },
] as const

export function SiteMenu({
  colorMode,
  onColorMode,
  soundOn,
  onSound,
  showSema,
  onShowSema,
  account,
  onSignIn,
  onSignOut,
  onNavigate,
  path,
  channelLabel,
  placement = 'desk',
}: SiteMenuProps) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  const items = useCallback(
    () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[data-menu-item]') ?? []),
    [],
  )

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false)
    if (returnFocus) requestAnimationFrame(() => triggerRef.current?.focus())
  }, [])

  // A route change (from the menu or anywhere else) closes it.
  useEffect(() => {
    setOpen(false)
  }, [path])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) close(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open, close])

  const focusAt = (index: number) => {
    const list = items()
    if (list.length === 0) return
    const next = list[(index + list.length) % list.length]
    for (const el of list) el.tabIndex = el === next ? 0 : -1
    next.focus()
  }

  const openAt = (where: 'first' | 'last') => {
    setOpen(true)
    requestAnimationFrame(() => focusAt(where === 'first' ? 0 : -1))
  }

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

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const list = items()
    const index = list.indexOf(document.activeElement as HTMLElement)
    switch (event.key) {
      case 'Escape':
        event.preventDefault()
        event.stopPropagation()
        close(true)
        return
      case 'Tab':
        close(false)
        return
      case 'ArrowDown':
        event.preventDefault()
        focusAt(index + 1)
        return
      case 'ArrowUp':
        event.preventDefault()
        focusAt(index - 1)
        return
      case 'Home':
        event.preventDefault()
        focusAt(0)
        return
      case 'End':
        event.preventDefault()
        focusAt(-1)
        return
      case 'ArrowLeft':
      case 'ArrowRight': {
        // Inside the color mode row, left and right move between the modes.
        const current = document.activeElement as HTMLElement | null
        if (!current?.dataset.menuMode) return
        event.preventDefault()
        focusAt(index + (event.key === 'ArrowRight' ? 1 : -1))
        return
      }
    }
  }

  const go = (to: string) => {
    close(false)
    onNavigate(to)
  }

  return (
    <div ref={wrapRef} className="sx-site-menu" data-placement={placement} data-testid="site-menu">
      <button
        ref={triggerRef}
        type="button"
        className="sx-site-menu-trigger sx-pressable"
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
      </button>

      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="Menu"
          className="sx-site-dropdown"
          data-testid="site-menu-dropdown"
          onKeyDown={onMenuKeyDown}
        >
          {LINKS.map(link => (
            <a
              key={link.path}
              href={`#${link.path}`}
              role="menuitem"
              tabIndex={-1}
              data-menu-item=""
              className="sx-site-menu-item"
              aria-current={path === link.path ? 'page' : undefined}
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                go(link.path)
              }}
            >
              <span className="sx-site-menu-icon">{link.icon}</span>
              <span>{link.label}</span>
            </a>
          ))}

          <div className="sx-site-menu-sep" role="separator" />

          <div className="sx-site-menu-group" id={`${menuId}-mode`}>
            Appearance
          </div>
          <div className="sx-site-modes" role="group" aria-labelledby={`${menuId}-mode`} data-mode={colorMode}>
            <span className="sx-site-modes-pill" aria-hidden="true" />
            {MODES.map(mode => (
              <button
                key={mode.id}
                type="button"
                role="menuitemradio"
                aria-checked={colorMode === mode.id}
                tabIndex={-1}
                data-menu-item=""
                data-menu-mode={mode.id}
                className="sx-site-mode"
                onClick={() => onColorMode(mode.id)}
              >
                {mode.icon}
                <span>{mode.label}</span>
              </button>
            ))}
          </div>

          <MenuSwitch label="Sounds" checked={soundOn} onChange={onSound} testId="site-menu-sound" />
          <MenuSwitch label="Show Sema" checked={showSema} onChange={onShowSema} testId="site-menu-sema" />

          {(account || onSignIn) && (
            <>
              <div className="sx-site-menu-sep" role="separator" />
              {account ? (
                <>
                  <a
                    href="#/profile"
                    role="menuitem"
                    tabIndex={-1}
                    data-menu-item=""
                    data-testid="site-menu-account"
                    className="sx-site-menu-item sx-site-menu-account"
                    onClick={event => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                      event.preventDefault()
                      go('/profile')
                    }}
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
                      {account.email && (
                        <span className="sx-site-menu-account-email">{account.email}</span>
                      )}
                    </span>
                  </a>
                  {onSignOut && (
                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      data-menu-item=""
                      data-testid="site-menu-sign-out"
                      className="sx-site-menu-item"
                      onClick={() => {
                        close(false)
                        onSignOut()
                      }}
                    >
                      <span className="sx-site-menu-icon">
                        <LogOut size={16} strokeWidth={2} aria-hidden="true" />
                      </span>
                      <span>Sign out</span>
                    </button>
                  )}
                </>
              ) : (
                onSignIn && (
                  <button
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    data-menu-item=""
                    data-testid="site-menu-sign-in"
                    className="sx-site-menu-item"
                    onClick={() => {
                      close(false)
                      onSignIn()
                    }}
                  >
                    <span className="sx-site-menu-icon">
                      <LogIn size={16} strokeWidth={2} aria-hidden="true" />
                    </span>
                    <span>Sign in</span>
                  </button>
                )
              )}
            </>
          )}

          {channelLabel && <p className="sx-site-menu-foot">{channelLabel}</p>}
        </div>
      )}
    </div>
  )
}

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
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked}
      tabIndex={-1}
      data-menu-item=""
      data-testid={testId}
      className="sx-site-menu-item sx-site-menu-switch-row"
      onClick={() => onChange(!checked)}
    >
      <span>{label}</span>
      <span className="sx-site-switch" aria-hidden="true">
        <span />
      </span>
    </button>
  )
}
