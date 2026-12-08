import { memo, useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ArrowLeft, User } from 'lucide-react'
import type { SiteAccount } from '../account'
import type { SyntaxChannel } from '../channel'
import { useSlidingPill } from '../components/capsule/useSlidingPill'
import { SearchField, type SiteSearchContext } from '../components/SearchField'
import { SyntaxMark } from '../components/SyntaxMark'
import { Part, Slot } from '../slots/Part'
import { Button } from '../ui/action'
import type { RouteState, SettingsOrigin, SettingsTab } from './routeState'
import { SiteMenu, type SiteMenuModel } from './SiteMenu'
import { useTabIntent } from './tabIntent'
import { usePageVisible } from './pageVisibility'
import { useInView } from '../home/HomeSema'
import { Sema, type SemaLookPoint } from '../sema/Sema'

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
  pendingPath?: string | null
  onTabGo?: (path: string) => void
}

type DeskMainTabKey = 'home' | 'library' | 'course'

/**
 * Where the profile button Sema glances next. Each look holds for a beat,
 * like someone glancing around a room: aside, up, a quick peek the other
 * way, then back to you. Centre comes up often so Sema keeps meeting your eye.
 */
const GLANCES: readonly { x: number; y: number; holdMs: number }[] = [
  { x: 0, y: 0, holdMs: 2600 },
  { x: -0.85, y: -0.15, holdMs: 1500 },
  { x: -0.55, y: -0.7, holdMs: 1100 },
  { x: 0, y: 0, holdMs: 2200 },
  { x: 0.9, y: 0.1, holdMs: 1300 },
  { x: 0.4, y: 0.65, holdMs: 900 },
  { x: 0, y: 0, holdMs: 2400 },
  { x: 0.75, y: -0.6, holdMs: 1200 },
  { x: -0.9, y: 0.2, holdMs: 800 },
  { x: 0, y: 0, holdMs: 2800 },
]

function useGlance(paused: boolean): SemaLookPoint {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (paused) return
    const timer = window.setTimeout(
      () => setIndex(i => (i + 1) % GLANCES.length),
      GLANCES[index]!.holdMs,
    )
    return () => window.clearTimeout(timer)
  }, [index, paused])
  const look = paused ? GLANCES[0]! : GLANCES[index]!
  return { x: look.x, y: look.y }
}

/** Sema's face inside the round profile button, glancing around, paused when off screen or hidden. */
function ProfileButtonSema({ reducedMotion }: { reducedMotion: boolean }) {
  const hostRef = useRef<HTMLSpanElement>(null)
  const pageVisible = usePageVisible()
  const inView = useInView(hostRef)
  const paused = reducedMotion || !pageVisible || !inView
  const lookAt = useGlance(paused)
  return (
    <span ref={hostRef} className="sx-profile-sema" aria-hidden="true" data-testid="profile-button-sema">
      <Sema
        variant="face"
        state="idle"
        size={38}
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

export const DesktopBar = memo(function DesktopBar({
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
  pendingPath: controlledPendingPath,
  onTabGo,
}: DesktopBarProps) {
  const isPhone = useIsPhoneViewport()
  const isSettingsArea = route.area === 'settings'
  const reducedMotion = Boolean(useReducedMotion())
  const localIntent = useTabIntent(route.cleanPath, onNavigate)
  const pendingPath = onTabGo ? (controlledPendingPath ?? null) : localIntent.pendingPath
  const go = onTabGo ?? localIntent.go

  if (isPhone) return null

  const isProfile = pendingPath ? pendingPath === '/profile' : route.cleanPath === '/profile'
  const searchMode =
    route.cleanPath === '/library'
      ? 'library'
      : route.cleanPath === '/add'
        ? 'add'
        : 'global'

  const profileInitial = account?.displayName?.trim().charAt(0).toUpperCase() || null

  function handleTabClick(path: string, isCurrent: boolean) {
    if (isCurrent) {
      onTabScrollTop()
      return
    }
    go(path)
  }

  return (
    <header className="sx-desk-bar" data-testid="desktop-bar">
      <div className="sx-desk-bar-inner">
        <div className="sx-desk-bar-left">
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

        <div className="sx-desk-bar-right">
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
          />

          <Slot id="frame.bar.end@1" model={{}} className="sx-bar-end-slot" />

          {menu && (
            <SiteMenu {...menu} onNavigate={onNavigate} path={route.cleanPath} />
          )}

          <a
            href="#/profile"
            className="sx-profile-btn sx-pressable"
            aria-label={account ? 'Profile' : 'Profile, signed out'}
            aria-current={isProfile ? 'page' : undefined}
            data-active={isProfile || undefined}
            data-testid="profile-button"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              handleTabClick('/profile', isProfile)
            }}
          >
            {account?.avatarUrl ? (
              <img
                src={account.avatarUrl}
                alt=""
                className="sx-profile-avatar"
              />
            ) : (menu?.showSema ?? true) ? (
              <ProfileButtonSema reducedMotion={reducedMotion} />
            ) : profileInitial ? (
              <span className="sx-profile-initial" aria-hidden="true">
                {profileInitial}
              </span>
            ) : (
              <User size={18} strokeWidth={1.85} aria-hidden="true" />
            )}
          </a>
        </div>
      </div>
    </header>
  )
})
