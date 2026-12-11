import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { AnimatePresence, m, type Variants } from 'framer-motion'
import { ChevronRight, DoorOpen, LogOut, Settings, User } from 'lucide-react'
import type { SiteAccount } from '../account'
import type { SemaExpressionName, SemaShapeName, SemaTailName } from '../sema/bloub'
import { Sema } from '../sema/Sema'
import { lookAtForGaze, type SemaCue } from '../sema/pixel/profileSemaEngine'
import { useProfileSema } from '../sema/pixel/useProfileSema'
import { logInfo } from '../core/log'

/**
 * The profile dropdown (D1, 2026-12-09). Signed in or in the demo, the round profile button opens this panel instead
 * of going to Profile; a modifier-click still opens #/profile. Signed out, the button stays a plain link to Profile
 * (DesktopBar keeps that path). The two Semas, the one in the button and the large one in the header, are driven by
 * the profile Sema engine and wear the head, tail and expression chosen in Settings.
 */
export interface ProfileMenuModel {
  /** A one-line summary from the account's own data ("12 lessons finished in 3 courses"). */
  summary?: string | null
  /** The two numbers shown as chips in the header: finished lessons and courses on. */
  stats?: { lessons: number; courses: number } | null
  semaShape: SemaShapeName
  semaTail: SemaTailName
  semaExpression: SemaExpressionName
  /** Sign out, or leave the demo when in the demo (the app's existing paths). */
  onSignOut?: () => void
}

export interface ProfileMenuProps extends ProfileMenuModel {
  account: SiteAccount | null
  isDemo: boolean
  /** Whether the current route is Profile (the button keeps its marks). */
  isProfile: boolean
  /** The current path: a route change closes the panel. */
  path: string
  onNavigate: (path: string) => void
  reducedMotion: boolean
  ariaLabel: string
  /** What the round button shows (the picture, the Sema or the initial). */
  renderButtonContent: (buttonCue: SemaCue, buttonBlink: number) => ReactNode
}

export const PROFILE_HEADER_SEMA_SIZE = 72

const ITEM_SELECTOR = '[role="menuitem"]'

/** One spring for the panel, from the button's corner; the rows follow a beat apart. */
const PANEL_SPRING = { type: 'spring', stiffness: 520, damping: 34, mass: 0.8 } as const

const PANEL_VARIANTS: Variants = {
  closed: {
    opacity: 0,
    scale: 0.82,
    y: -6,
    transition: { ...PANEL_SPRING, staggerChildren: 0.025, staggerDirection: -1 },
  },
  open: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { ...PANEL_SPRING, delayChildren: 0.03, staggerChildren: 0.035 },
  },
}

const ROW_VARIANTS: Variants = {
  closed: { opacity: 0, y: -4, transition: { duration: 0.12 } },
  open: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 600, damping: 36 } },
}

const FADE_VARIANTS: Variants = {
  closed: { opacity: 0, transition: { duration: 0.16 } },
  open: { opacity: 1, transition: { duration: 0.16 } },
}

const STILL_ROW: Variants = { closed: { opacity: 1 }, open: { opacity: 1 } }

interface Row {
  id: 'profile' | 'settings' | 'sign-out'
  label: string
  icon: ReactNode
  farewell: boolean
}

export function ProfileMenu({
  account,
  isDemo,
  isProfile,
  path,
  onNavigate,
  reducedMotion,
  ariaLabel,
  summary,
  stats,
  semaShape,
  semaTail,
  semaExpression,
  onSignOut,
  renderButtonContent,
}: ProfileMenuProps) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLAnchorElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const focusOnOpen = useRef<'first' | 'last' | 'panel'>('panel')
  const menuId = useId()
  const sema = useProfileSema(semaExpression)
  const { react } = sema

  const rows: Row[] = [
    { id: 'profile', label: 'Your Profile', icon: <User size={16} strokeWidth={2} aria-hidden="true" />, farewell: false },
    { id: 'settings', label: 'Settings', icon: <Settings size={16} strokeWidth={2} aria-hidden="true" />, farewell: false },
    ...(onSignOut
      ? [
          {
            id: 'sign-out' as const,
            label: isDemo ? 'Leave the Demo' : 'Sign Out',
            icon: isDemo ? (
              <DoorOpen size={16} strokeWidth={2} aria-hidden="true" />
            ) : (
              <LogOut size={16} strokeWidth={2} aria-hidden="true" />
            ),
            farewell: true,
          },
        ]
      : []),
  ]

  const close = useCallback(
    (reason: 'escape' | 'outside' | 'route' | 'select' | 'toggle' | 'tab', returnFocus: boolean) => {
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

  const openMenu = useCallback(
    (focus: 'first' | 'last' | 'panel') => {
      focusOnOpen.current = focus
      setOpen(true)
      react('open')
      logInfo('frame', 'profile_menu.open', 'Opened the profile menu.', { focus, demo: isDemo })
    },
    [react, isDemo],
  )

  // A route change, from the panel or anywhere else, closes it.
  const lastPath = useRef(path)
  useEffect(() => {
    if (lastPath.current === path) return
    lastPath.current = path
    close('route', true)
  }, [path, close])

  // Where focus goes once the panel is there.
  useEffect(() => {
    if (!open) return
    const panel = panelRef.current
    if (!panel) return
    const items = Array.from(panel.querySelectorAll<HTMLElement>(ITEM_SELECTOR))
    const target =
      focusOnOpen.current === 'first' ? items[0] : focusOnOpen.current === 'last' ? items[items.length - 1] : panel
    target?.focus({ preventScroll: true })
  }, [open])

  // Escape from anywhere, and a press outside, close it.
  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (wrapRef.current?.contains(event.target as Node)) return
      close('outside', true)
    }
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      close('escape', true)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, close])

  const focusItem = (index: number) => {
    const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(ITEM_SELECTOR) ?? [])
    if (items.length === 0) return
    items[((index % items.length) + items.length) % items.length]?.focus()
  }

  const onPanelKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(ITEM_SELECTOR) ?? [])
    const index = items.indexOf(document.activeElement as HTMLElement)
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        focusItem(index === -1 ? 0 : index + 1)
        break
      case 'ArrowUp':
        event.preventDefault()
        focusItem(index === -1 ? items.length - 1 : index - 1)
        break
      case 'Home':
        event.preventDefault()
        focusItem(0)
        break
      case 'End':
        event.preventDefault()
        focusItem(items.length - 1)
        break
      case 'Tab':
        close('tab', false)
        break
    }
  }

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

  const choose = (row: Row) => {
    close('select', true)
    if (row.id === 'profile') onNavigate('/profile')
    else if (row.id === 'settings') onNavigate('/settings')
    else onSignOut?.()
  }

  const lookAtRow = (row: Row, index: number) => {
    react(row.farewell ? 'farewell' : 'row', { row: index, rowCount: rows.length })
  }

  const buttonCue = sema.snapshot.cues.button
  const headerCue = sema.snapshot.cues.header
  const name = account?.displayName?.trim() || (isDemo ? 'Demo Account' : 'Your Account')
  const subline = isDemo ? 'Demo Account' : account?.email ?? null
  const panelVariants = reducedMotion ? FADE_VARIANTS : PANEL_VARIANTS
  const rowVariants = reducedMotion ? STILL_ROW : ROW_VARIANTS

  return (
    <div ref={wrapRef} className="sx-profile-menu" data-testid="profile-menu" data-open={open || undefined}>
      <a
        ref={buttonRef}
        href="#/profile"
        className="sx-profile-btn sx-pressable"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        data-demo={isDemo || undefined}
        aria-current={isProfile ? 'page' : undefined}
        data-active={isProfile || undefined}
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
        {renderButtonContent(buttonCue, sema.snapshot.blinks.button)}
      </a>

      <AnimatePresence>
        {open && (
          <m.div
            ref={panelRef}
            key="profile-panel"
            id={menuId}
            role="menu"
            aria-label="Profile"
            tabIndex={-1}
            className="sx-profile-panel"
            data-testid="profile-panel"
            data-reaction={sema.snapshot.reaction}
            style={{ transformOrigin: 'top right' }}
            variants={panelVariants}
            initial="closed"
            animate="open"
            exit="closed"
            onKeyDown={onPanelKeyDown}
          >
            <m.div className="sx-profile-panel-head" variants={rowVariants} data-testid="profile-panel-head">
              <span className="sx-profile-panel-sema" aria-hidden="true" data-testid="profile-header-sema">
                <Sema
                  variant="full"
                  size={PROFILE_HEADER_SEMA_SIZE}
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
              <span className="sx-profile-panel-who">
                <span className="sx-profile-panel-name" data-testid="profile-panel-name">
                  {name}
                </span>
                {subline && (
                  <span className="sx-profile-panel-sub" data-testid="profile-panel-sub">
                    {subline}
                  </span>
                )}
              </span>
              {(stats || summary) && (
                <span className="sx-profile-panel-stats" data-testid="profile-panel-summary" aria-label={summary ?? undefined}>
                  {stats ? (
                    <>
                      <span className="sx-profile-panel-stat" aria-hidden="true">
                        <strong>{stats.lessons}</strong> {stats.lessons === 1 ? 'Lesson' : 'Lessons'}
                      </span>
                      <span className="sx-profile-panel-stat" aria-hidden="true">
                        <strong>{stats.courses}</strong> {stats.courses === 1 ? 'Course' : 'Courses'}
                      </span>
                    </>
                  ) : (
                    <span className="sx-profile-panel-stat">{summary}</span>
                  )}
                </span>
              )}
            </m.div>

            <div
              className="sx-profile-panel-rows"
              role="none"
              onPointerLeave={() => react('attend')}
            >
              {rows.map((row, index) => [
                row.farewell ? <div key="divider" className="sx-profile-panel-divider" role="separator" /> : null,
                <m.button
                  key={row.id}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  className={`sx-profile-panel-row${row.farewell ? ' is-farewell' : ''}`}
                  data-testid={`profile-menu-${row.id}`}
                  variants={rowVariants}
                  onPointerEnter={() => lookAtRow(row, index)}
                  onFocus={() => lookAtRow(row, index)}
                  onBlur={event => {
                    if (!panelRef.current?.contains(event.relatedTarget as Node | null)) react('attend')
                  }}
                  onClick={() => choose(row)}
                >
                  <span className="sx-profile-panel-row-icon">{row.icon}</span>
                  <span className="sx-profile-panel-row-label">{row.label}</span>
                  {!row.farewell && (
                    <span className="sx-profile-panel-row-chevron" aria-hidden="true">
                      <ChevronRight size={16} strokeWidth={2} />
                    </span>
                  )}
                </m.button>,
              ])}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** The one-line summary: lessons finished and courses, from the data already on the account or demo. */
export function profileSummary(lessonsFinished: number, courses: number): string {
  if (courses <= 0) return 'No courses yet'
  const lessons = `${lessonsFinished} ${lessonsFinished === 1 ? 'lesson' : 'lessons'} finished`
  return `${lessons} in ${courses} ${courses === 1 ? 'course' : 'courses'}`
}
