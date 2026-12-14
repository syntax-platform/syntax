import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ArrowLeft, User, X } from 'lucide-react'
import type { SiteAccount } from '../account'
import { useAccountMode } from '../account/accountState'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import type { SyntaxChannel } from '../core/channel'
import { useSlidingPill } from '../components/capsule/useSlidingPill'
import { SearchField, type SiteSearchContext } from '../components/SearchField'
import { SyntaxMark } from '../components/SyntaxMark'
import { Part, Slot } from '../slots/Part'
import { Button } from '../ui/action'
import { profileTabOf, type CourseOrigin, type RouteState, type SettingsOrigin } from './routeState'
import { SettingsTabs } from './SettingsTabs'
import { SiteMenu, type SiteMenuModel } from './SiteMenu'
import { CreateDeskNav, CreateOpenButton } from '../create/CreateBar'
import { ProfileMenu, type ProfileMenuModel } from './ProfileMenu'
import { useTabIntent } from './tabIntent'
import { useCourseTab } from './useCourseTab'
import { closeOpenLesson, useOpenLesson } from './openLesson'
import { usePageVisible } from './pageVisibility'
import { useInView } from '../home/HomeSema'
import { Sema } from '../sema/Sema'
import { useGlance } from '../sema/useGlance'
import type { SemaExpressionName, SemaShapeName } from '../sema/bloub'
import { lookAtForGaze, type SemaCue } from '../sema/pixel/profileSemaEngine'
import { DEFAULT_SEMA_EXPRESSION, DEFAULT_SEMA_SHAPE } from '../settings/settingsModel'
import { SchoolCrest } from '../v3/TeacherAvatar'
import type { DemoSchool } from '../v3/demoData'
import { getJoinedSchools, useStudentState } from '../v3/studentStore'

export interface DesktopBarProps {
  route: RouteState
  settingsOrigin: SettingsOrigin
  courseOrigin?: CourseOrigin
  searchRef: RefObject<HTMLInputElement | null>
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
  onTabGo?: (path: string, onReselect?: () => void) => void
}

type DeskMainTabKey = 'home' | 'library' | 'course' | `school:${string}`

export const PROFILE_BUTTON_SEMA_SIZE = 42

/**
 * The whole pixel Sema inside the round profile button, glancing around, paused when off screen or hidden.
 * Size 42 puts the head 3 px inside the 40 px button on every side at 1x, 2x and 3x (an even size keeps it on
 * whole pixels), and edge="smooth" gives the pixel art a clean anti-aliased silhouette instead of a stair-step one.
 * It wears the head shape and expression chosen in Settings (the face variant draws no tail). While the profile
 * dropdown is open, the profile Sema engine's cue takes over its look, expression and blink.
 */
export function ProfileButtonSema({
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
  onTabClick: (path: string) => void
  reducedMotion: boolean
}) {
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

      <SettingsTabs active={route.settingsTab} onNavigate={onTabClick} />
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


/** How far an open search reaches past its round button (search.css, --open less 40). */
const SEARCH_REACH = 220

/**
 * Whether an open search would lie over the tabs, which then fade while it is open. The answer changes nothing that
 * is measured here. The bar used to fold things away by an answer that depended on the last one, and in one browser
 * it went back and forth on every frame, for ever.
 */
function useSearchCovers(inner: RefObject<HTMLElement | null>, left: RefObject<HTMLElement | null>, right: RefObject<HTMLElement | null>, deps: unknown[]): boolean {
  const [covers, setCovers] = useState(false)
  useLayoutEffect(() => {
    const innerEl = inner.current, leftEl = left.current, rightEl = right.current
    if (!innerEl || !leftEl || !rightEl || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const style = getComputedStyle(innerEl)
      const available = innerEl.clientWidth - parseFloat(style.paddingLeft || '0') - parseFloat(style.paddingRight || '0')
      const gap = parseFloat(style.columnGap || style.gap || '0') || 0
      setCovers(leftEl.scrollWidth + gap + rightEl.offsetWidth + SEARCH_REACH > available)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(innerEl)
    observer.observe(leftEl)
    observer.observe(rightEl)
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return covers
}

function DesktopMainNav({
  route,
  courseOrigin,
  pendingPath,
  onTabClick,
  reducedMotion,
}: {
  route: RouteState
  courseOrigin?: CourseOrigin
  pendingPath: string | null
  onTabClick: (path: string) => void
  reducedMotion: boolean
}) {
  const navRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const installedNavRef = useRef<HTMLElement>(null)
  const installedTrackRef = useRef<HTMLDivElement>(null)
  const student = useStudentState()
  const openLesson = useOpenLesson()
  const joinedSchools = getJoinedSchools(student)
  const isSchoolMode = student.mode === 'school' && joinedSchools.length > 0
  // The lesson bubble (R10) stays after leaving the lesson, until × or the lesson is finished.
  const onBubbleLesson = Boolean(openLesson && route.area === 'course' && route.courseId === openLesson.courseId)
  const isCourseFromInstalled = isSchoolMode && openLesson?.parent === 'installed'
  const isCourseFromMain = Boolean(openLesson) && !isCourseFromInstalled
  const parentKey: DeskMainTabKey | null =
    openLesson && isCourseFromMain
      ? openLesson.parent === 'library'
        ? 'library'
        : (openLesson.parent as DeskMainTabKey)
      : null

  const pendingKey: DeskMainTabKey | 'installed' | null =
    pendingPath === '/'
      ? 'home'
      : pendingPath === '/library'
        ? 'library'
        : pendingPath === '/installed' || pendingPath === '/others'
          ? 'installed'
          : pendingPath?.startsWith('/course/') && openLesson && pendingPath.startsWith(`/course/${encodeURIComponent(openLesson.courseId)}`)
            ? (isCourseFromInstalled ? 'installed-course' as const : 'course') as DeskMainTabKey
            : pendingPath?.startsWith('/school/')
              ? (`school:${decodeURIComponent(pendingPath.slice('/school/'.length).split('/')[0] || '')}` as DeskMainTabKey)
              : null

  const activeMainKey: DeskMainTabKey | null =
    pendingKey === 'installed' || (pendingKey as string) === 'installed-course'
      ? null
      : pendingKey
        ? pendingKey
        : onBubbleLesson && isCourseFromMain
          ? 'course'
          : onBubbleLesson
            ? null
            : route.mainTab && route.mainTab !== 'installed'
              ? route.mainTab
              : null

  const activeInstalledKey: 'installed' | 'course' | null =
    pendingKey === 'installed'
      ? 'installed'
      : (pendingKey as string) === 'installed-course'
        ? 'course'
        : pendingKey !== null
          ? null
          : onBubbleLesson && isCourseFromInstalled
            ? 'course'
            : route.cleanPath === '/installed'
              ? 'installed'
              : null

  const courseInfo = openLesson
    ? { id: openLesson.courseId, name: openLesson.name, path: `/course/${encodeURIComponent(openLesson.courseId)}`, hue: openLesson.hue }
    : null

  const mainCourse = useCourseTab(isCourseFromMain ? courseInfo : null, true, reducedMotion)
  const installedCourse = useCourseTab(isCourseFromInstalled ? courseInfo : null, true, reducedMotion)

  const closeBubble = () => {
    if (!openLesson) return
    const stillOnIt = route.area === 'course' && route.courseId === openLesson.courseId
    const back = openLesson.closePath
    closeOpenLesson('closed', stillOnIt)
    if (stillOnIt) onTabClick(back)
  }

  const pill = useSlidingPill<DeskMainTabKey>(isHiddenDesktopBar() ? null : activeMainKey, [navRef, trackRef])
  const registerMainCourse = pill.register('course')
  const mainCourseTabRef = useCallback(
    (el: HTMLElement | null) => {
      mainCourse.tabRef.current = el
      registerMainCourse(el)
    },
    [mainCourse.tabRef, registerMainCourse],
  )

  const installedPill = useSlidingPill<'installed' | 'course'>(
    isHiddenDesktopBar() ? null : activeInstalledKey,
    [installedNavRef, installedTrackRef],
  )
  const registerInstalledCourse = installedPill.register('course')
  const installedCourseTabRef = useCallback(
    (el: HTMLElement | null) => {
      installedCourse.tabRef.current = el
      registerInstalledCourse(el)
    },
    [installedCourse.tabRef, registerInstalledCourse],
  )

  const installedSoloActive = activeInstalledKey === 'installed' && !installedCourse.tab

  const tabs: Array<{ id: DeskMainTabKey; label: string; path: string; mark?: DemoSchool }> = isSchoolMode
    ? [
        { id: 'home', label: 'Home', path: '/' },
        ...joinedSchools.map(school => ({
          id: `school:${school.id}` as DeskMainTabKey,
          label: school.name,
          path: `/school/${encodeURIComponent(school.id)}`,
          mark: school,
        })),
      ]
    : [
        { id: 'home', label: 'Home', path: '/' },
        { id: 'library', label: 'Library', path: '/library' },
      ]

  return (
    <m.div
      className="sx-desk-main-nav-group"
      initial={reducedMotion ? false : { opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -12 }}
      transition={reducedMotion ? INSTANT_TRANSITION : AREA_TRANSITION}
    >
      <nav
        ref={navRef}
        className="sx-capsule sx-main-capsule"
        aria-label="Main"
        data-ready={pill.ready ? 'true' : undefined}
        onKeyDown={handleTabArrowKeys}
      >
        <span className="sx-main-capsule-outline" aria-hidden="true">
          <span ref={mainCourse.outlineRef} className="sx-main-capsule-edge" />
          <span className="sx-main-capsule-cap" />
        </span>
        <div ref={trackRef} className="sx-capsule-track">
          {activeMainKey !== null && (
            <span
              className="sx-capsule-pill sx-main-pill-fade"
              data-place="measured"
              data-testid="active-tab-pill"
              aria-hidden="true"
              ref={pill.pillRef}
              style={pill.pillStyle}
            />
          )}
          {tabs.map(tab => {
            const active = activeMainKey === tab.id
            return (
              <a
                key={tab.id}
                ref={pill.register(tab.id)}
                href={`#${tab.path}`}
                data-nav-tab={tab.id}
                data-active={active || undefined}
                data-parent={parentKey === tab.id || undefined}
                aria-current={active ? 'page' : undefined}
                className="sx-capsule-item"
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                    return
                  }
                  event.preventDefault()
                  onTabClick(tab.path)
                }}
              >
                {tab.mark && (
                  <span className="sx-tab-school-icon" aria-hidden="true">
                    <SchoolCrest school={tab.mark} size={15} />
                  </span>
                )}
                <span className="sx-capsule-label" data-label={tab.label}>
                  {tab.label}
                </span>
              </a>
            )
          })}

          {mainCourse.tab && (() => {
            const pair = mainCourse.tab.hue ? COURSE_HUE_LINE_COLORS[mainCourse.tab.hue] : null
            return (
              <div
                ref={mainCourseTabRef}
                data-leaving={mainCourse.open ? undefined : 'true'}
                data-active={activeMainKey === 'course' || undefined}
                className="sx-capsule-item sx-tab-item-course"
              >
                <a
                  href={`#/course/${encodeURIComponent(mainCourse.tab.id)}`}
                  data-nav-tab={mainCourse.open ? 'course' : undefined}
                  aria-hidden={mainCourse.open ? undefined : true}
                  tabIndex={mainCourse.open ? undefined : -1}
                  aria-current={activeMainKey === 'course' ? 'page' : undefined}
                  title={mainCourse.tab.name}
                  className="sx-tab-course-link"
                  onClick={event => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                    event.preventDefault()
                    if (mainCourse.tab) onTabClick(mainCourse.tab.path)
                  }}
                >
                  {pair && (
                    <span
                      className="sx-tab-course-dot"
                      aria-hidden="true"
                      style={{ '--dot-l': pair.light, '--dot-d': pair.dark } as CSSProperties}
                    />
                  )}
                  <span className="sx-capsule-label sx-tab-label-course">{mainCourse.tab.name}</span>
                </a>
                {mainCourse.open && (
                  <button
                    type="button"
                    className="sx-tab-course-close"
                    aria-label={`Close ${mainCourse.tab.name}`}
                    data-testid="course-tab-close"
                    onClick={event => {
                      event.stopPropagation()
                      closeBubble()
                    }}
                  >
                    <X size={13} strokeWidth={2.5} aria-hidden="true" />
                  </button>
                )}
              </div>
            )
          })()}
        </div>
      </nav>

      {isSchoolMode && (
        <div ref={mainCourse.followerRef} className="sx-installed-follower">
          <nav
            ref={installedNavRef}
            className="sx-capsule sx-main-capsule sx-installed-capsule"
            aria-label="Installed"
            data-ready={installedPill.ready ? 'true' : undefined}
            data-has-popout={installedCourse.open ? 'true' : undefined}
            data-has-tray={installedCourse.tab ? 'true' : undefined}
            data-solo-active={installedSoloActive ? 'true' : undefined}
            onKeyDown={handleTabArrowKeys}
          >
            <span className="sx-main-capsule-outline" aria-hidden="true">
              <span ref={installedCourse.outlineRef} className="sx-main-capsule-edge" />
              <span className="sx-main-capsule-cap" />
            </span>
            <div ref={installedTrackRef} className="sx-capsule-track">
              {activeInstalledKey !== null && (
                <span
                  className="sx-capsule-pill sx-main-pill-fade"
                  data-place="measured"
                  data-testid="installed-active-pill"
                  aria-hidden="true"
                  ref={installedPill.pillRef}
                  style={installedPill.pillStyle}
                />
              )}
              <a
                ref={installedPill.register('installed')}
                href="#/installed"
                className="sx-capsule-item sx-installed-tab"
                data-nav-tab="installed"
                data-testid="installed-bubble"
                data-active={activeInstalledKey === 'installed' ? 'true' : undefined}
                data-behind={installedCourse.open ? 'true' : undefined}
                data-parent={isCourseFromInstalled || undefined}
                aria-current={activeInstalledKey === 'installed' ? 'page' : undefined}
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  onTabClick('/installed')
                }}
              >
                <span className="sx-capsule-label" data-label="Installed">
                  Installed
                </span>
              </a>

              {installedCourse.tab && (() => {
                const pair = installedCourse.tab.hue ? COURSE_HUE_LINE_COLORS[installedCourse.tab.hue] : null
                return (
                  <div
                    ref={installedCourseTabRef}
                    data-leaving={installedCourse.open ? undefined : 'true'}
                    data-active={activeInstalledKey === 'course' || undefined}
                    data-testid="installed-course-tab"
                    className="sx-capsule-item sx-tab-item-course"
                  >
                    <a
                      href={`#/course/${encodeURIComponent(installedCourse.tab.id)}`}
                      data-nav-tab={installedCourse.open ? 'course' : undefined}
                      aria-hidden={installedCourse.open ? undefined : true}
                      tabIndex={installedCourse.open ? undefined : -1}
                      aria-current={activeInstalledKey === 'course' ? 'page' : undefined}
                      title={installedCourse.tab.name}
                      className="sx-tab-course-link"
                      onClick={event => {
                        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                        event.preventDefault()
                        if (installedCourse.tab) onTabClick(installedCourse.tab.path)
                      }}
                    >
                      {pair && (
                        <span
                          className="sx-tab-course-dot"
                          aria-hidden="true"
                          style={{ '--dot-l': pair.light, '--dot-d': pair.dark } as CSSProperties}
                        />
                      )}
                      <span className="sx-capsule-label sx-tab-label-course">{installedCourse.tab.name}</span>
                    </a>
                    {installedCourse.open && (
                      <button
                        type="button"
                        className="sx-tab-course-close"
                        aria-label={`Close ${installedCourse.tab.name}`}
                        data-testid="installed-course-close"
                        onClick={event => {
                          event.stopPropagation()
                          closeBubble()
                        }}
                      >
                        <X size={13} strokeWidth={2.5} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )
              })()}
            </div>
          </nav>
        </div>
      )}
    </m.div>
  )
}

export const DesktopBar = memo(function DesktopBar({
  route,
  settingsOrigin,
  courseOrigin,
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
  const isPhone = useIsPhoneViewport()
  const isSettingsArea = route.area === 'settings'
  const isCreateArea = route.area === 'create'
  const reducedMotion = Boolean(useReducedMotion())
  const innerRef = useRef<HTMLDivElement>(null)
  const leftRef = useRef<HTMLDivElement>(null)
  const farewell = useRef<SVGCircleElement>(null)
  const rightRef = useRef<HTMLDivElement>(null)
  const localIntent = useTabIntent(route.cleanPath, onNavigate)
  const pendingPath = onTabGo ? (controlledPendingPath ?? null) : localIntent.pendingPath
  const go = onTabGo ?? localIntent.go
  const searchCovers = useSearchCovers(innerRef, leftRef, rightRef, [isPhone, route.area, route.cleanPath, route.courseName])
  const isDemo = useAccountMode() === 'demo'

  if (isPhone) return null

  const isProfile = pendingPath ? pendingPath === '/profile' : profileTabOf(route.cleanPath) !== null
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

  function handleTabClick(path: string) {
    go(path, onTabScrollTop)
  }

  return (
    <header className="sx-desk-bar" data-testid="desktop-bar" data-search-covers={searchCovers || undefined}>
      <div className="sx-desk-bar-inner" ref={innerRef}>
        <div className="sx-desk-bar-left" ref={leftRef}>
          <SyntaxMark
            channel={channel}
            targetPath={logoTargetPath}
            onNavigate={onNavigate}
            label={isCreateArea ? 'Create' : undefined}
          />

          <Part
            id="frame.nav@1"
            model={{ route, onNavigate, isPhone: false }}
            className="sx-part-token-scope"
          >
            <div className="sx-desk-nav-stage">
            <AnimatePresence mode="wait" initial={false}>
              {isCreateArea ? (
                <CreateDeskNav key="desk-create-nav" onNavigate={onNavigate} />
              ) : isSettingsArea ? (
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
                  courseOrigin={courseOrigin}
                  pendingPath={pendingPath}
                  onTabClick={handleTabClick}
                  reducedMotion={reducedMotion}
                />
              )}
            </AnimatePresence>
            </div>
          </Part>
        </div>

        <div
          className="sx-desk-bar-right"
          ref={rightRef}
          // The Library and Installed have their own compact search, so the bar's search steps aside there.
          data-search-away={route.cleanPath === '/library' || route.cleanPath === '/installed' || undefined}
        >
          <SearchField
            inputRef={searchRef}
            value={searchValue}
            onChange={onSearchChange}
            mode={searchMode}
            showShortcutHint={true}
            inDeskBar={true}
            onNavigate={onNavigate}
            globalOpenSignal={globalSearchSignal}
            onLibraryKeyAction={onLibrarySearchKey}
            searchContext={searchContext}
          />

          <Slot id="frame.bar.end@1" model={{}} className="sx-bar-end-slot" />

          {!isCreateArea && <CreateOpenButton />}

          {menu && (
            <SiteMenu {...menu} onNavigate={onNavigate} path={route.cleanPath} />
          )}

          <div className="sx-profile-control">
            {(account || isDemo) && profileMenu ? (
              <ProfileMenu
                {...profileMenu}
                onSignOut={profileMenu.onSignOut && (() => {
                  // Keep the stroke mounted across the change to the signed-out link.
                  if (!reducedMotion) {
                    farewell.current?.animate?.([
                      { strokeDashoffset: 1, opacity: 1 },
                      { strokeDashoffset: 0, opacity: 1, offset: 0.7 },
                      { strokeDashoffset: 0, opacity: 0 },
                    ], { duration: 440, easing: 'ease-out' })
                  }
                  profileMenu.onSignOut?.()
                })}
                // The compact form on Profile and in Create (owner, 2026-12-13); the Sema card everywhere else.
                form={isCreateArea || route.cleanPath === '/profile' || route.cleanPath.startsWith('/profile/') ? 'compact' : 'card'}
                account={account}
                isDemo={isDemo}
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
                className="sx-profile-btn"
                aria-label={profileLabel}
                data-demo={isDemo || undefined}
                aria-current={isProfile ? 'page' : undefined}
                data-active={isProfile || undefined}
                data-testid="profile-button"
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  handleTabClick('/profile')
                }}
              >
                {renderProfileContent({})}
              </a>
            )}
            <svg className="sx-profile-farewell" viewBox="0 0 44 44" aria-hidden="true">
              <circle ref={farewell} cx="22" cy="22" r="21" pathLength="1" strokeDasharray="1"
                stroke="currentColor" strokeWidth="2" fill="none" opacity="0" />
            </svg>
          </div>
        </div>
      </div>
    </header>
  )
})
