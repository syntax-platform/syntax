import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowUpRight, Blocks, Bug, ChevronRight, Compass, DoorOpen, House, LayoutDashboard, LibraryBig, LogOut, Newspaper, PenLine, Plus, Terminal, User, type LucideIcon } from 'lucide-react'
import { openLogViewer } from '../core/dev/logViewerControl'
import { useSlidingPill } from '../components/capsule/useSlidingPill'
import type { ColorModePreference } from '../core/theme/colorMode'
import { IconButton } from '../ui/action'
import { MenuItem, MenuPanel, MenuSeparator } from '../ui/menu'
import { AI_CHOICES } from '../create/ai'
import { openCreate } from '../create/createSheetState'
import type { SemaExpressionName, SemaShapeName } from '../sema/bloub'
import { Sema } from '../sema/Sema'
import { setHomeEditing } from '../home/homeEditing'
import { COMMUNITY_TAB, COMMUNITY_URL, openSite } from '../core/addresses'

/**
 * The site menu that sits beside the profile button. It holds what a
 * learner reaches for from anywhere, in three bands: the four places as big tiles, a short list
 * of what is yours to manage, and the choices that change how Syntax looks and sounds, their
 * switches one height and lined up on the right. The same on a desk and, larger, on a phone. Built on the shared ui/menu shell, ui/action
 * controls, and the shared Switch row so menu and Settings stay one family.
 */
export interface SiteMenuModel {
  colorMode: ColorModePreference
  onColorMode: (mode: ColorModePreference) => void
  soundOn: boolean
  onSound: (on: boolean) => void
  showSema: boolean
  onShowSema: (on: boolean) => void
  /** Who is learning: the first row on a phone, where the profile button opens the page and not a dropdown. */
  person?: { name: string; line: string; avatarUrl: string | null; semaShape: SemaShapeName; semaExpression: SemaExpressionName } | null
  /** Dev, Beta and local: a "Logs" row opens the log drawer (it no longer floats over the page). */
  showLogs?: boolean
  /** Sign Out, or Leave the Demo: the last row on a phone, where this menu is also the profile menu. */
  leave?: { demo: boolean; onSelect: () => void } | null
}

export interface SiteMenuProps extends SiteMenuModel {
  onNavigate: (path: string) => void
  /** The current path, so the menu closes when the route changes. */
  path: string
  channelLabel?: string
  placement?: 'desk' | 'phone'
  /**
   * On a phone the menu opens from your picture, and is your profile menu too: the button shows `face`
   * (your picture or Sema) instead of three lines. `active` rings it while you are on Profile.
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

const PLACES: ReadonlyArray<{ path: string; label: string; icon: LucideIcon }> = [
  { path: '/', label: 'Home', icon: House },
  { path: '/library', label: 'Library', icon: LibraryBig },
  // Community is a website of its own, opened in its own tab.
  { path: COMMUNITY_URL, label: 'Community', icon: Compass },
]

/** Settings is in neither: on a desk it is in the profile menu, on a phone it has its own button in the bar. */
const MANAGE: typeof PLACES = [
  { path: '/settings/courses', label: 'Your Courses', icon: Blocks },
  { path: '/add', label: 'Add Tools or Files', icon: Plus },
]

const ICON = { size: 16, strokeWidth: 2, 'aria-hidden': true } as const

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
    <>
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
    </>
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
  leave = null,
  onNavigate,
  path,
  channelLabel,
  placement = 'desk',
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
    if (event.key === 'Tab') {
      close(false)
      return
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const current = document.activeElement as HTMLElement | null
      const pair = current?.closest<HTMLElement>('.sx-site-menu-pairs')
      if (current && pair) {
        const beside = event.key === 'ArrowRight' ? current.nextElementSibling : current.previousElementSibling
        event.preventDefault()
        if (beside instanceof HTMLElement) beside.focus()
        return
      }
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
        anchorRef={triggerRef}
        testId="site-menu-dropdown"
        className="sx-site-dropdown"
      >
        {placement === 'phone' && !person && (
          <MenuItem icon={<User {...ICON} />} testId="site-menu-sign-in" onSelect={() => go('/profile')}>
            Sign In
          </MenuItem>
        )}
        {placement === 'phone' && person && (
          <button type="button" role="menuitem" className="sx-menu-item sx-site-menu-person" data-testid="site-menu-person" onClick={() => go('/profile')}>
            <span className="sx-site-menu-face" aria-hidden="true">
              {person.avatarUrl ? (
                <img src={person.avatarUrl} alt="" />
              ) : (
                <Sema variant="face" size={46} edge="smooth" shape={person.semaShape} expression={person.semaExpression} interactive={false} followCursor={false} decorative animationPaused />
              )}
            </span>
            <span className="sx-menu-item-label">
              <b>{person.name}</b>
              <small>{person.line}</small>
            </span>
            <span className="sx-site-menu-person-go" aria-hidden="true">
              <ChevronRight size={18} strokeWidth={2} />
            </span>
          </button>
        )}
        <div className="sx-site-menu-pairs is-places">
          {/* A phone's tab bar already holds Home and Library. */}
          {PLACES.filter(place => placement !== 'phone' || !place.path.startsWith('/')).map(place => (
            <MenuItem key={place.path} icon={<place.icon {...ICON} />} hint={place.path.startsWith('/') ? undefined : <ArrowUpRight {...ICON} />} onSelect={() => go(place.path)}>
              {place.label}
            </MenuItem>
          ))}
          <MenuItem icon={<Newspaper {...ICON} />} testId="site-menu-whats-new" onSelect={() => go('/whats-new')}>
            What's New
          </MenuItem>
        </div>

        <MenuSeparator />

        <div className="sx-site-menu-pairs is-manage">
          {/* On a desk Create is in the bar; on a phone it is the first thing to manage, with the AIs it works with. */}
          {placement === 'phone' && (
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
          {MANAGE.map(place => (
            <MenuItem key={place.path} icon={<place.icon {...ICON} />} onSelect={() => go(place.path)}>
              {place.label}
            </MenuItem>
          ))}
          <MenuItem
            icon={<LayoutDashboard {...ICON} />}
            testId="site-menu-edit-home"
            onSelect={() => {
              go('/')
              setHomeEditing(true, 'menu')
            }}
          >
            Edit Home
          </MenuItem>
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

        <MenuSeparator />

        <div className="sx-site-menu-prefs">
          <div className="sx-site-menu-switch-row">
            <span id={`${menuId}-mode`} className="sx-menu-item-label">
              Theme
            </span>
            <MenuModeSwitchRow colorMode={colorMode} onColorMode={onColorMode} labelledBy={`${menuId}-mode`} />
          </div>
          <MenuSwitch label="Sounds" checked={soundOn} onChange={onSound} testId="site-menu-sound" />
          <MenuSwitch label="Show Sema" checked={showSema} onChange={onShowSema} testId="site-menu-sema" />
        </div>

        {placement === 'phone' && leave && (
          <div className="sx-site-menu-leave">
            <MenuSeparator />
            <MenuItem
              icon={leave.demo ? <DoorOpen {...ICON} /> : <LogOut {...ICON} />}
              testId="site-menu-leave"
              onSelect={() => {
                close(false)
                leave.onSelect()
              }}
            >
              {leave.demo ? 'Leave the Demo' : 'Sign Out'}
            </MenuItem>
          </div>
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
