import { memo, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ArrowLeft, User } from 'lucide-react'
import type { SiteAccount } from '../account'
import { useAccountMode } from '../account/accountState'
import type { SyntaxChannel } from '../channel'
import { useSlidingPill } from '../components/capsule/useSlidingPill'
import { SearchField, type SiteSearchContext } from '../components/SearchField'
import { SyntaxMark } from '../components/SyntaxMark'
import { Part, Slot } from '../slots/Part'
import { Button } from '../ui/action'
import type { RouteState, SettingsOrigin, SettingsTab } from './routeState'
import { SiteMenu, type SiteMenuModel } from './SiteMenu'
import { ProfileMenu, type ProfileMenuModel } from './ProfileMenu'
import { useTabIntent } from './tabIntent'
import { usePageVisible } from './pageVisibility'
import { useInView } from '../home/HomeSema'
import { Sema } from '../sema/Sema'
import { useGlance } from '../sema/useGlance'
import type { SemaExpressionName, SemaShapeName } from '../sema/bloub'
import { lookAtForGaze, type SemaCue } from '../sema/pixel/profileSemaEngine'
import { DEFAULT_SEMA_EXPRESSION, DEFAULT_SEMA_SHAPE } from '../settings/settingsModel'

export interface DesktopBarProps {
  route: RouteState
  settingsOrigin: SettingsOrigin
  searchRef: RefObject<HTMLInputElement>
  searchValue: string
  onSearchChange: (next: string) => void
  onNavigate: (path: string) => void
  onTabScrollTop: () => void
  account: SiteAccount | null
  channel: SyntaxChannel
  logoTargetPath: string
  globalSearchSignal?: number
  onLibrarySearchKey?: (action: 'enter' | 'down') => void
  searchContext?: SiteSearchContext
  menu?: SiteMenuModel
  /** Signed in or in the demo, the profile button opens this dropdown (D1); without it the button is a link. */
  profileMenu?: ProfileMenuModel
  pendingPath?: string | null
  onTabGo?: (path: string) => void
}

type DeskMainTabKey = 'home' | 'library' | 'course'

export const PROFILE_BUTTON_SEMA_SIZE = 42

/**
 * The whole pixel Sema inside the round profile button, glancing around, paused when off screen or hidden.
 * Size 42 puts the head 3 px inside the 40 px button on every side at 1x, 2x and 3x (an even size keeps it on
 * whole pixels), and edge="smooth" gives the pixel art a clean anti-aliased silhouette instead of a stair-step one.
 * It wears the head shape and expression chosen in Settings (the face variant draws no tail). While the profile
 * dropdown is open, the profile Sema engine's cue takes over its look, expression and blink.
 */
function ProfileButtonSema({
  reducedMotion,
  shape,
  expression,
  cue,
  blinkKey = 0,
}: {
  reducedMotion: boolean
  shape: SemaShapeName
  expression: SemaExpressionName
  cue?: SemaCue
  blinkKey?: number
}) {
  const hostRef = useRef<HTMLSpanElement>(null)
  const pageVisible = usePageVisible()
  const inView = useInView(hostRef)
  const paused = reducedMotion || !pageVisible || !inView
  const glance = useGlance(paused || Boolean(cue?.gaze))
  const lookAt = cue?.gaze ? lookAtForGaze(cue.gaze) : glance
  return (
    <span ref={hostRef} className="sx-profile-sema" aria-hidden="true" data-testid="profile-button-sema">
      <Sema
        variant="face"
        state={cue?.state ?? 'idle'}
        shape={shape}
        expression={cue?.expression ?? expression}
        blinkKey={blinkKey}
        size={PROFILE_BUTTON_SEMA_SIZE}
        edge="smooth"
        interactive={false}
        followCursor={false}
        lookAt={lookAt}
        animationPaused={paused}
        decorative={true}
      />
    </span>
  )
}

const AREA_TRANSITION = {
  duration: 0.24,
  ease: [0.2, 0.8, 0.2, 1] as const,
}

const INSTANT_TRANSITION = {
  duration: 0,
} as const

function handleTabArrowKeys(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  const container = event.currentTarget
  const tabs = Array.from(container.querySelectorAll<HTMLElement>('[data-nav-tab]'))
  if (tabs.length < 2) return
  const index = tabs.indexOf(document.activeElement as HTMLElement)
  if (index === -1) return
  event.preventDefault()
  const nextIndex =
    event.key === 'ArrowRight'
      ? (index + 1) % tabs.length
      : (index - 1 + tabs.length) % tabs.length
  tabs[nextIndex]?.focus()
}

function DesktopSettingsNav({
  route,
  settingsOrigin,
  onNavigate,
  onTabClick,
  reducedMotion,
}: {
  route: RouteState
  settingsOrigin: SettingsOrigin
  onNavigate: (path: string) => void
  onTabClick: (path: string, isCurrent: boolean) => void
  reducedMotion: boolean
}) {
  const navRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const activeKey: SettingsTab | null = route.settingsTab
  const pill = useSlidingPill<SettingsTab>(activeKey, [navRef, trackRef])

  return (
    <m.div
      key="desk-settings-nav"
      className="sx-desk-settings-group"
      initial={reducedMotion ? false : { opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 12 }}
      transition={reducedMotion ? INSTANT_TRANSITION : AREA_TRANSITION}
    >
      <Button
        variant="outline"
        className="sx-back-bubble"
        aria-label={`Back to ${settingsOrigin.label}`}
        data-testid="settings-back-bubble"
        onClick={() => onNavigate(settingsOrigin.path)}
      >
        <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
        <span className="sx-back-bubble-label">{settingsOrigin.label}</span>
      </Button>

      <nav
        ref={navRef}
        className="sx-capsule"
        aria-label="Settings sections"
        data-ready={pill.ready ? 'true' : undefined}
        onKeyDown={handleTabArrowKeys}
      >
        <div ref={trackRef} className="sx-capsule-track">
          {activeKey !== null && (
            <span
              className="sx-capsule-pill"
              data-place="measured"
              data-testid="active-tab-pill"
              aria-hidden="true"
              ref={pill.pillRef}
              style={pill.pillStyle}
            />
          )}
          {(
            [
              { id: 'settings', label: 'Settings', path: '/settings' },
              { id: 'extensions', label: 'Extensions', path: '/settings/extensions' },
              { id: 'add', label: 'Add', path: '/add' },
            ] as const
          ).map(tab => {
            const active = activeKey === tab.id
            return (
              <a
                key={tab.id}
                ref={pill.register(tab.id)}
                href={`#${tab.path}`}
                data-nav-tab={tab.id}
                data-active={active || undefined}
                aria-current={active ? 'page' : undefined}
                className="sx-capsule-item"
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                    return
                  }
                  event.preventDefault()
                  onTabClick(tab.path, active)
                }}
              >
                <span className="sx-capsule-label">{tab.label}</span>
              </a>
            )
          })}
        </div>
      </nav>
    </m.div>
  )
}

function isHiddenDesktopBar(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(max-width: 639px)').matches
}

function useIsPhoneViewport(): boolean {
  const [isPhone, setIsPhone] = useState<boolean>(isHiddenDesktopBar)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 639px)')
    const onChange = () => setIsPhone(mq.matches)
    onChange()
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    }
    mq.addListener(onChange)
    return () => mq.removeListener(onChange)
  }, [])
  return isPhone
}


/**
 * How much room the bar has (owner, 2026-12-09: nothing may squeeze the tabs).
 * The mark and the tabs always keep their natural width. When they and a full
 * search field do not fit, the search field folds into an icon ("compact");
 * when even that does not fit, the back button drops its label and a long
 * course name shortens ("tight"). Measured on resize, with a little
 * hysteresis so it never flickers at the edge.
 */
type BarRoom = 'full' | 'compact' | 'tight'
const SEARCH_FULL_WIDTH = 248
const SEARCH_ICON_WIDTH = 44
const ROOM_HYSTERESIS = 16

function useBarRoom(inner: RefObject<HTMLElement | null>, left: RefObject<HTMLElement | null>, right: RefObject<HTMLElement | null>, deps: unknown[]): BarRoom {
  const [room, setRoom] = useState<BarRoom>('full')
  const roomRef = useRef<BarRoom>('full')
  useLayoutEffect(() => {
    const innerEl = inner.current, leftEl = left.current, rightEl = right.current
    if (!innerEl || !leftEl || !rightEl || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const style = getComputedStyle(innerEl)
      const available = innerEl.clientWidth - parseFloat(style.paddingLeft || '0') - parseFloat(style.paddingRight || '0')
      const gap = parseFloat(style.columnGap || style.gap || '0') || 0
      const current = roomRef.current
      const leftNeed = leftEl.scrollWidth
      // The right side's width with the search field folded, whatever it shows now.
      const rightFolded = rightEl.scrollWidth - (current === 'full' ? SEARCH_FULL_WIDTH - SEARCH_ICON_WIDTH : 0)
      const rightFull = rightFolded + SEARCH_FULL_WIDTH - SEARCH_ICON_WIDTH
      const slack = current === 'full' ? 0 : ROOM_HYSTERESIS
      let next: BarRoom = 'full'
      if (leftNeed + gap + rightFull + slack > available) next = 'compact'
      if (leftNeed + gap + rightFolded + (current === 'tight' ? ROOM_HYSTERESIS : 0) > available) next = 'tight'
      if (next !== current) {
        roomRef.current = next
        setRoom(next)
      }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(innerEl)
    observer.observe(leftEl)
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return room
}

function DesktopMainNav({
  route,
  pendingPath,
  onTabClick,
  onTabScrollTop,
  reducedMotion,
}: {
  route: RouteState
  pendingPath: string | null
  onTabClick: (path: string, isCurrent: boolean) => void
  onTabScrollTop: () => void
  reducedMotion: boolean
}) {
  const navRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const hasCourseTab = Boolean(route.area === 'course' && route.courseId && route.courseName)
  const pendingKey: DeskMainTabKey | null =
    pendingPath === '/' ? 'home' : pendingPath === '/library' ? 'library' : null
  const activeKey: DeskMainTabKey | null = pendingKey ?? (hasCourseTab ? 'course' : route.mainTab)
  const pill = useSlidingPill<DeskMainTabKey>(isHiddenDesktopBar() ? null : activeKey, [navRef, trackRef])

  return (
    <m.nav
      ref={navRef}
      key="desk-main-nav"
      className="sx-capsule"
      aria-label="Main"
      data-ready={pill.ready ? 'true' : undefined}
      initial={reducedMotion ? false : { opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -12 }}
      transition={reducedMotion ? INSTANT_TRANSITION : AREA_TRANSITION}
      onKeyDown={handleTabArrowKeys}
    >
      <div ref={trackRef} className="sx-capsule-track">
        {activeKey !== null && (
          <span
            className="sx-capsule-pill"
            data-place="measured"
            data-testid="active-tab-pill"
            aria-hidden="true"
            ref={pill.pillRef}
            style={pill.pillStyle}
          />
        )}
        {(
          [
            { id: 'home', label: 'Home', path: '/' },
            { id: 'library', label: 'Library', path: '/library' },
          ] as const
        ).map(tab => {
          const active = activeKey === tab.id
          return (
            <a
              key={tab.id}
              ref={pill.register(tab.id)}
              href={`#${tab.path}`}
              data-nav-tab={tab.id}
              data-active={active || undefined}
              aria-current={active ? 'page' : undefined}
              className="sx-capsule-item"
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                  return
                }
                event.preventDefault()
                onTabClick(tab.path, active)
              }}
            >
              <span className="sx-capsule-label">{tab.label}</span>
            </a>
          )
        })}

        {hasCourseTab && route.courseId && route.courseName && (
          <a
            ref={pill.register('course')}
            href={`#/course/${encodeURIComponent(route.courseId)}`}
            data-nav-tab="course"
            data-active="true"
            aria-current="page"
            title={route.courseName}
            className="sx-capsule-item sx-tab-item-course"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                return
              }
              event.preventDefault()
              onTabScrollTop()
            }}
          >
            <span className="sx-capsule-label sx-tab-label-course">{route.courseName}</span>
          </a>
        )}
      </div>
    </m.nav>
  )
}

/**
 * The top bar on desk and tablet widths; on a phone the bottom tab bar takes
 * over and this renders nothing. The phone check lives here, in front of
 * every other hook: the bar's own hooks run in DesktopBarBody, which is only
 * mounted at desk widths, so crossing the 640px breakpoint mounts or
 * unmounts it and never changes how many hooks one component calls (a hook
 * after an early `return null` crashed the page on every resize across the
 * breakpoint, React error 300, P4).
 */
export const DesktopBar = memo(function DesktopBar(props: DesktopBarProps) {
  const isPhone = useIsPhoneViewport()
  if (isPhone) return null
  return <DesktopBarBody {...props} />
})

function DesktopBarBody({
  route,
  settingsOrigin,
  searchRef,
  searchValue,
  onSearchChange,
  onNavigate,
  onTabScrollTop,
  account,
  channel,
  logoTargetPath,
  globalSearchSignal,
  onLibrarySearchKey,
  searchContext,
  menu,
  profileMenu,
  pendingPath: controlledPendingPath,
  onTabGo,
}: DesktopBarProps) {
  const isSettingsArea = route.area === 'settings'
  const reducedMotion = Boolean(useReducedMotion())
  const innerRef = useRef<HTMLDivElement>(null)
  const leftRef = useRef<HTMLDivElement>(null)
  const rightRef = useRef<HTMLDivElement>(null)
  const localIntent = useTabIntent(route.cleanPath, onNavigate)
  const pendingPath = onTabGo ? (controlledPendingPath ?? null) : localIntent.pendingPath
  const go = onTabGo ?? localIntent.go
  const barRoom = useBarRoom(innerRef, leftRef, rightRef, [route.area, route.cleanPath, route.courseName])
  const isDemo = useAccountMode() === 'demo'

  const isProfile = pendingPath ? pendingPath === '/profile' : route.cleanPath === '/profile'
  const searchMode =
    route.cleanPath === '/library'
      ? 'library'
      : route.cleanPath === '/add'
        ? 'add'
        : 'global'

  const profileInitial = account?.displayName?.trim().charAt(0).toUpperCase() || null

  const profileLabel = isDemo ? 'Profile, demo account' : account ? 'Profile' : 'Profile, sign in'

  function renderProfileContent({
    cue,
    blinkKey,
    shape = DEFAULT_SEMA_SHAPE,
    expression = DEFAULT_SEMA_EXPRESSION,
  }: {
    cue?: SemaCue
    blinkKey?: number
    shape?: SemaShapeName
    expression?: SemaExpressionName
  }) {
    if (!account && !isDemo) {
      // Signed out (owner, 2026-12-09): the plain grey person outline,
      // with a small dot at the top right that means "sign in here".
      return (
        <>
          <User size={19} strokeWidth={1.85} aria-hidden="true" className="sx-profile-signed-out-icon" />
          <span className="sx-profile-sign-in-dot" aria-hidden="true" />
        </>
      )
    }
    if (account?.avatarUrl) return <img src={account.avatarUrl} alt="" className="sx-profile-avatar" />
    if (menu?.showSema ?? true) {
      return (
        <ProfileButtonSema
          reducedMotion={reducedMotion}
          shape={shape}
          expression={expression}
          cue={cue}
          blinkKey={blinkKey}
        />
      )
    }
    if (profileInitial) {
      return (
        <span className="sx-profile-initial" aria-hidden="true">
          {profileInitial}
        </span>
      )
    }
    return <User size={18} strokeWidth={1.85} aria-hidden="true" />
  }

  function handleTabClick(path: string, isCurrent: boolean) {
    if (isCurrent) {
      onTabScrollTop()
      return
    }
    go(path)
  }

  return (
    <header className="sx-desk-bar" data-testid="desktop-bar" data-room={barRoom}>
      <div className="sx-desk-bar-inner" ref={innerRef}>
        <div className="sx-desk-bar-left" ref={leftRef}>
          <SyntaxMark
            channel={channel}
            targetPath={logoTargetPath}
            onNavigate={onNavigate}
          />

          <Part
            id="frame.nav@1"
            model={{ route, onNavigate, isPhone: false }}
            className="sx-part-token-scope"
          >
            <div className="sx-desk-nav-stage">
            <AnimatePresence mode="wait" initial={false}>
              {isSettingsArea ? (
                <DesktopSettingsNav
                  key="desk-settings-nav"
                  route={route}
                  settingsOrigin={settingsOrigin}
                  onNavigate={onNavigate}
                  onTabClick={handleTabClick}
                  reducedMotion={reducedMotion}
                />
              ) : (
                <DesktopMainNav
                  key="desk-main-nav"
                  route={route}
                  pendingPath={pendingPath}
                  onTabClick={handleTabClick}
                  onTabScrollTop={onTabScrollTop}
                  reducedMotion={reducedMotion}
                />
              )}
            </AnimatePresence>
            </div>
          </Part>
        </div>

        <div className="sx-desk-bar-right" ref={rightRef}>
          <SearchField
            inputRef={searchRef}
            value={searchValue}
            onChange={onSearchChange}
            mode={searchMode}
            showShortcutHint={true}
            onNavigate={onNavigate}
            globalOpenSignal={globalSearchSignal}
            onLibraryKeyAction={onLibrarySearchKey}
            searchContext={searchContext}
            collapsibleOnPhone={barRoom !== 'full'}
          />

          <Slot id="frame.bar.end@1" model={{}} className="sx-bar-end-slot" />

          {menu && (
            <SiteMenu {...menu} onNavigate={onNavigate} path={route.cleanPath} />
          )}

          {(account || isDemo) && profileMenu ? (
            <ProfileMenu
              {...profileMenu}
              account={account}
              isDemo={isDemo}
              isProfile={isProfile}
              path={route.cleanPath}
              onNavigate={onNavigate}
              reducedMotion={reducedMotion}
              ariaLabel={profileLabel}
              renderButtonContent={(cue, blinkKey) =>
                renderProfileContent({ cue, blinkKey, shape: profileMenu.semaShape, expression: profileMenu.semaExpression })
              }
            />
          ) : (
            <a
              href="#/profile"
              className="sx-profile-btn sx-pressable"
              aria-label={profileLabel}
              data-demo={isDemo || undefined}
              aria-current={isProfile ? 'page' : undefined}
              data-active={isProfile || undefined}
              data-testid="profile-button"
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                handleTabClick('/profile', isProfile)
              }}
            >
              {renderProfileContent({})}
            </a>
          )}
        </div>
      </div>
    </header>
  )
}
