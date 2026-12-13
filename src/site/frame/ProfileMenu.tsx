import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { DoorOpen, LogOut, Settings, User } from 'lucide-react'
import type { SiteAccount } from '../account'
import type { SemaExpressionName, SemaShapeName, SemaTailName } from '../sema/bloub'
import { Sema } from '../sema/Sema'
import { lookAtForGaze, type SemaCue } from '../sema/pixel/profileSemaEngine'
import { useProfileSema } from '../sema/pixel/useProfileSema'
import { MenuItem, MenuPanel, MenuSeparator } from '../ui/menu'
import { logInfo } from '../core/log'

/**
 * The profile menu (plan/design/profile-menu.md). Signed in or in the demo, the round profile button opens it instead
 * of going to Profile; a modifier-click still opens #/profile. Signed out, the button stays a plain link to Profile
 * (DesktopBar keeps that path). It is the shared menu (ui/menu) with a header that says who you are, in one of two
 * forms: the Sema card (a framed card with the large Sema and your two numbers) or the compact form (a smaller Sema
 * and one line about your progress). Sema greets you once when it opens and does not react to the rows.
 */
export interface ProfileMenuModel {
  /** Finished lessons and courses on, counted from the account's own data as Profile counts them. */
  stats?: { lessons: number; courses: number } | null
  semaShape: SemaShapeName
  semaTail: SemaTailName
  semaExpression: SemaExpressionName
  /** Sign out, or leave the demo when in the demo (the app's existing paths). */
  onSignOut?: () => void
}

/** "card", the Sema card, by default; "compact" on Profile and in Create (DesktopBar chooses). */
export type ProfileMenuForm = 'card' | 'compact'

export interface ProfileMenuProps extends ProfileMenuModel {
  form?: ProfileMenuForm
  account: SiteAccount | null
  isDemo: boolean
  /** The current path: a route change closes the menu. */
  path: string
  onNavigate: (path: string) => void
  reducedMotion: boolean
  ariaLabel: string
  /** What the round button shows (the picture, the Sema or the initial). */
  renderButtonContent: (buttonCue: SemaCue, buttonBlink: number) => ReactNode
}

const HEADER_SEMA_SIZE: Record<ProfileMenuForm, number> = { card: 72, compact: 56 }

type FocusOnOpen = 'first' | 'last' | 'panel'
type CloseReason = 'dismiss' | 'escape' | 'route' | 'select' | 'toggle'

const ICON = { size: 16, strokeWidth: 2, 'aria-hidden': true } as const

export function ProfileMenu({
  form = 'card',
  account,
  isDemo,
  path,
  onNavigate,
  reducedMotion,
  ariaLabel,
  stats,
  semaShape,
  semaTail,
  semaExpression,
  onSignOut,
  renderButtonContent,
}: ProfileMenuProps) {
  const [open, setOpen] = useState(false)
  const [focusOnOpen, setFocusOnOpen] = useState<FocusOnOpen>('panel')
  const wrapRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLAnchorElement>(null)
  const menuId = useId()
  const sema = useProfileSema(semaExpression)
  const { react } = sema

  const close = useCallback(
    (reason: CloseReason, returnFocus: boolean) => {
      setOpen(prev => {
        if (prev) logInfo('frame', 'profile_menu.close', 'Closed the profile menu.', { reason })
        return false
      })
      react('close')
      if (!returnFocus) return
      requestAnimationFrame(() => {
        const active = document.activeElement
        // Only take focus back when it was in the menu or nowhere; a click on another control keeps its focus.
        if (!active || active === document.body || wrapRef.current?.contains(active)) {
          buttonRef.current?.focus({ preventScroll: true })
        }
      })
    },
    [react],
  )

  const openMenu = (focus: FocusOnOpen) => {
    setFocusOnOpen(focus)
    setOpen(true)
    react('open')
    logInfo('frame', 'profile_menu.open', 'Opened the profile menu.', { focus, demo: isDemo })
  }

  // A route change, from the menu or anywhere else, closes it.
  const lastPath = useRef(path)
  useEffect(() => {
    if (lastPath.current === path) return
    lastPath.current = path
    close('route', true)
  }, [path, close])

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

  const choose = (to: '/profile' | '/settings' | 'leave') => {
    close('select', true)
    if (to === 'leave') onSignOut?.()
    else onNavigate(to)
  }

  const name = account?.displayName?.trim() || (isDemo ? 'Demo Account' : 'Your Account')
  const subline = isDemo ? 'Demo Account' : account?.email ?? null
  const headerCue = sema.snapshot.cues.header
  const compact = form === 'compact'

  return (
    <div ref={wrapRef} className="sx-profile-menu" data-testid="profile-menu" data-open={open || undefined}>
      <a
        ref={buttonRef}
        href="#/profile"
        className="sx-profile-btn"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        data-demo={isDemo || undefined}
        data-open={open || undefined}
        data-testid="profile-button"
        onClick={event => {
          // A modifier-click keeps the link: a new tab or window on Profile.
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          if (open) close('toggle', true)
          else openMenu('panel')
        }}
        onKeyDown={onButtonKeyDown}
      >
        {renderButtonContent(sema.snapshot.cues.button, sema.snapshot.blinks.button)}
      </a>

      <MenuPanel
        open={open}
        onClose={restoreFocus => close(restoreFocus ? 'escape' : 'dismiss', Boolean(restoreFocus))}
        ariaLabel={`Profile, ${name}`}
        id={menuId}
        align="end"
        initialFocus={focusOnOpen}
        anchorRef={buttonRef}
        testId="profile-panel"
        className="sx-profile-panel"
      >
        <div className="sx-profile-menu-head" data-form={form} data-testid="profile-panel-head">
          <span className="sx-profile-menu-head-sema" aria-hidden="true" data-testid="profile-header-sema">
            <Sema
              variant="full"
              size={HEADER_SEMA_SIZE[form]}
              shape={semaShape}
              tail={semaTail}
              expression={headerCue.expression}
              state={headerCue.state}
              lookAt={lookAtForGaze(headerCue.gaze)}
              blinkKey={sema.snapshot.blinks.header}
              followCursor={false}
              interactive={false}
              decorative={true}
              animationPaused={reducedMotion}
            />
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
            {stats &&
              (compact ? (
                <span className="sx-profile-menu-head-line" data-testid="profile-panel-summary">
                  {profileSummary(stats.lessons, stats.courses)}
                </span>
              ) : (
                <span className="sx-profile-menu-head-stats" data-testid="profile-panel-stats">
                  <Stat value={stats.lessons} one="Lesson" many="Lessons" />
                  <Stat value={stats.courses} one="Course" many="Courses" />
                </span>
              ))}
          </span>
        </div>
        {compact && <MenuSeparator />}
        <MenuItem icon={<User {...ICON} />} testId="profile-menu-profile" onSelect={() => choose('/profile')}>
          Your Profile
        </MenuItem>
        <MenuItem icon={<Settings {...ICON} />} testId="profile-menu-settings" onSelect={() => choose('/settings')}>
          Settings
        </MenuItem>
        {onSignOut && (
          <>
            <MenuSeparator />
            <MenuItem
              icon={isDemo ? <DoorOpen {...ICON} /> : <LogOut {...ICON} />}
              testId="profile-menu-sign-out"
              onSelect={() => choose('leave')}
            >
              {isDemo ? 'Leave the Demo' : 'Sign Out'}
            </MenuItem>
          </>
        )}
      </MenuPanel>
    </div>
  )
}

/** The compact form's line: "12 lessons finished in 3 courses". */
export function profileSummary(lessonsFinished: number, courses: number): string {
  if (courses <= 0) return 'No courses yet'
  const lessons = `${lessonsFinished} ${lessonsFinished === 1 ? 'lesson' : 'lessons'} finished`
  return `${lessons} in ${courses} ${courses === 1 ? 'course' : 'courses'}`
}

/** One number set large over its word: "13" over "Lessons". */
function Stat({ value, one, many }: { value: number; one: string; many: string }) {
  return (
    <span className="sx-profile-menu-head-stat">
      <strong>{value}</strong> {value === 1 ? one : many}
    </span>
  )
}
