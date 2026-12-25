import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { LogOut, Settings, ShieldCheck, User } from 'lucide-react'
import type { SiteAccount } from '../account'
import { useAdminPower } from '../admin/adminPower'
import { MenuItem, MenuPanel, MenuSeparator } from '../ui/menu'
import { logInfo } from '../core/log'
import { hideAtEnd, showAtEnd, useAtEnd } from '../shell/barEnd'
import { routePreloadProps } from './routePreload'

/**
 * The profile menu (plan/design/profile-menu.md). Signed in, the round profile button opens it instead
 * of going to Profile; a modifier-click still opens #/profile. Signed out, the button stays a plain link to Profile
 * (DesktopBar keeps that path). It is the shared menu (ui/menu) with a header that says who you are: your picture, your
 * name, your account and one line about your progress.
 */
export interface ProfileMenuModel {
  /** Finished lessons, counted from the account's own data as Profile counts them. */
  stats?: { lessons: number } | null
  /** Sign out (the app's existing path). */
  onSignOut?: () => void
}

export interface ProfileMenuProps extends ProfileMenuModel {
  account: SiteAccount | null
  /** The current path: a route change closes the menu. */
  path: string
  onNavigate: (path: string) => void
  ariaLabel: string
  /** Your picture: the photo or your initial. The round button shows it, and the header larger. */
  picture: ReactNode
}

type FocusOnOpen = 'first' | 'last' | 'panel'
type CloseReason = 'dismiss' | 'escape' | 'route' | 'select' | 'toggle'

const ICON = { size: 18, strokeWidth: 1.9, 'aria-hidden': true } as const

export function ProfileMenu({
  account,
  path,
  onNavigate,
  ariaLabel,
  stats,
  onSignOut,
  picture,
}: ProfileMenuProps) {
  const open = useAtEnd('profile')
  const openRef = useRef(open)
  openRef.current = open
  const [focusOnOpen, setFocusOnOpen] = useState<FocusOnOpen>('panel')
  const wrapRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLAnchorElement>(null)
  const menuId = useId()
  // Asked for as the pointer comes near, so the menu does not grow a line once it is open.
  const [near, setNear] = useState(false)
  const power = useAdminPower(account?.uid ?? null, open || near)

  const close = useCallback(
    (reason: CloseReason, returnFocus: boolean) => {
      if (openRef.current) logInfo('frame', 'profile_menu.close', 'Closed the profile menu.', { reason })
      hideAtEnd('profile')
      if (!returnFocus) return
      requestAnimationFrame(() => {
        const active = document.activeElement
        // Only take focus back when it was in the menu or nowhere; a click on another control keeps its focus.
        if (!active || active === document.body || wrapRef.current?.contains(active)) {
          buttonRef.current?.focus({ preventScroll: true })
        }
      })
    },
    [],
  )

  const openMenu = (focus: FocusOnOpen) => {
    setFocusOnOpen(focus)
    showAtEnd('profile')
    logInfo('frame', 'profile_menu.open', 'Opened the profile menu.', {
      focus,
    })
  }

  // A route change, from the menu or anywhere else, closes it. With the menu shut it leaves focus alone: taking it put
  // a ring on the picture after Back.
  const lastPath = useRef(path)
  useEffect(() => {
    if (lastPath.current === path) return
    lastPath.current = path
    if (open) close('route', true)
  }, [path, open, close])

  const onButtonKeyDown = (event: KeyboardEvent<HTMLAnchorElement>) => {
    if (event.key === 'ArrowDown' || event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      if (open) close('toggle', true)
      else openMenu('first')
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      openMenu('last')
    }
  }

  const choose = (to: '/profile' | '/settings' | '/admin' | 'leave') => {
    close('select', false)
    if (to === 'leave') onSignOut?.()
    else onNavigate(to)
  }

  const name = account?.displayName?.trim() || 'Your Account'
  const subline = account?.email ?? null

  return (
    <div ref={wrapRef} className="sx-profile-menu" data-testid="profile-menu" data-open={open || undefined}>
      <a
        ref={buttonRef}
        href="/profile"
        className="sx-profile-btn"
        data-line=""
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        data-open={open || undefined}
        data-testid="profile-button"
        {...routePreloadProps('/profile')}
        onClick={event => {
          // A modifier-click keeps the link: a new tab or window on Profile.
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          if (open) close('toggle', true)
          else openMenu('panel')
        }}
        onPointerEnter={() => setNear(true)}
        onFocus={() => setNear(true)}
        onKeyDown={onButtonKeyDown}
      >
        {picture}
      </a>

      <MenuPanel
        open={open}
        onClose={restoreFocus => close(restoreFocus ? 'escape' : 'dismiss', Boolean(restoreFocus))}
        ariaLabel={`Profile, ${name}`}
        title="Profile"
        id={menuId}
        align="end"
        initialFocus={focusOnOpen}
        anchorRef={buttonRef}
        testId="profile-panel"
        className="sx-profile-panel"
      >
        <div className="sx-profile-menu-head" data-testid="profile-panel-head">
          <span className="sx-profile-menu-head-picture" aria-hidden="true" data-testid="profile-header-picture">
            {picture}
          </span>
          <span className="sx-profile-menu-head-who">
            <span className="sx-profile-menu-head-name" data-testid="profile-panel-name">
              {name}
            </span>
            {subline && (
              <span className="sx-profile-menu-head-line" data-testid="profile-panel-sub">
                {subline}
              </span>
            )}
            {stats && (
              <span className="sx-profile-menu-head-line" data-testid="profile-panel-summary">
                {profileSummary(stats.lessons)}
              </span>
            )}
          </span>
        </div>
        <MenuSeparator />
        <div className="sx-site-menu-group">
          <MenuItem
            icon={<User {...ICON} />}
            testId="profile-menu-profile"
            onSelect={() => choose('/profile')}
            {...routePreloadProps('/profile')}
          >
            Your Profile
          </MenuItem>
          <MenuItem
            icon={<Settings {...ICON} />}
            testId="profile-menu-settings"
            onSelect={() => choose('/settings')}
            {...routePreloadProps('/settings')}
          >
            Settings
          </MenuItem>
          {power && !path.startsWith('/admin') && (
            <MenuItem icon={<ShieldCheck {...ICON} />} testId="profile-menu-admin" onSelect={() => choose('/admin')} {...routePreloadProps('/admin')}>
              Admin
            </MenuItem>
          )}
        </div>
        {onSignOut && (
          <>
            <MenuSeparator />
            <div className="sx-site-menu-group">
              <MenuItem
                icon={<LogOut {...ICON} />}
                testId="profile-menu-sign-out"
                onSelect={() => choose('leave')}
              >
                Sign Out
              </MenuItem>
            </div>
          </>
        )}
      </MenuPanel>
    </div>
  )
}

/** The header's line: "12 lessons finished". */
export function profileSummary(lessonsFinished: number): string {
  return lessonsFinished === 0
    ? 'No lessons finished yet'
    : `${lessonsFinished} ${lessonsFinished === 1 ? 'lesson' : 'lessons'} finished`
}
