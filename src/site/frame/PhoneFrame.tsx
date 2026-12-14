import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from 'react'
import { ArrowLeft, User, X } from 'lucide-react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import type { SyntaxChannel } from '../core/channel'
import { HomeTabIcon, LibraryTabIcon } from '../components/FrameIcons'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import type { SiteAccount } from '../account'
import type { DemoSchool } from '../v3/demoData'
import { closeOpenLesson, useOpenLesson, type OpenLesson } from './openLesson'
import { ProfileButtonSema } from './DesktopBar'
import type { SemaExpressionName, SemaShapeName } from '../sema/bloub'
import { DEFAULT_SEMA_EXPRESSION, DEFAULT_SEMA_SHAPE } from '../settings/settingsModel'
import { SearchField, type SiteSearchContext } from '../components/SearchField'
import { SyntaxMark } from '../components/SyntaxMark'
import { Part, Slot } from '../slots/Part'
import { IconButton } from '../ui/action'
import { profileTabOf, type CourseOrigin, type RouteState, type SettingsOrigin } from './routeState'
import { SettingsTabs } from './SettingsTabs'
import { SiteMenu, type SiteMenuModel } from './SiteMenu'
import { CreatePhoneBar } from '../create/CreateBar'
import { useTabIntent } from './tabIntent'
import { SchoolCrest } from '../v3/TeacherAvatar'
import { getJoinedSchools, useStudentState } from '../v3/studentStore'

export interface PhoneTopBarProps {
  route: RouteState
  settingsOrigin: SettingsOrigin
  courseOrigin?: CourseOrigin
  onCourseBack?: () => void
  searchRef: RefObject<HTMLInputElement | null>
  searchValue: string
  onSearchChange: (next: string) => void
  onNavigate: (path: string) => void
  channel: SyntaxChannel
  logoTargetPath: string
  globalSearchSignal?: number
  phoneFocusSignal?: number
  onLibrarySearchKey?: (action: 'enter' | 'down') => void
  searchContext?: SiteSearchContext
  menu?: SiteMenuModel
  /** Profile sits at the right of the phone top bar (AGREED.md R2). */
  account?: SiteAccount | null
  isDemo?: boolean
  semaShape?: SemaShapeName
  semaExpression?: SemaExpressionName
}

export interface PhoneBottomBarProps {
  route: RouteState
  settingsOrigin: SettingsOrigin
  hidden: boolean
  onNavigate: (path: string) => void
  onTabScrollTop: () => void
  pendingPath?: string | null
  onTabGo?: (path: string, onReselect?: () => void) => void
}

function handleTabArrowKeys(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[data-nav-tab]'))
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

export const PhoneTopBar = memo(function PhoneTopBar({
  route,
  settingsOrigin,
  courseOrigin,
  onCourseBack,
  searchRef,
  searchValue,
  onSearchChange,
  onNavigate,
  channel,
  logoTargetPath,
  globalSearchSignal,
  phoneFocusSignal,
  onLibrarySearchKey,
  searchContext,
  menu,
  account = null,
  isDemo = false,
  semaShape = DEFAULT_SEMA_SHAPE,
  semaExpression = DEFAULT_SEMA_EXPRESSION,
}: PhoneTopBarProps) {
  const reducedMotion = useReducedMotion() ?? false
  const isPrimaryTop =
    !route.isNotHere &&
    (route.cleanPath === '/' ||
      route.cleanPath === '/welcome' ||
      route.cleanPath === '/library' ||
      route.cleanPath === '/installed' ||
      Boolean(route.schoolId) ||
      profileTabOf(route.cleanPath) !== null)

  const isSettingsArea = route.area === 'settings'
  const isCreateArea = route.area === 'create'
  const isAdd = route.cleanPath === '/add'

  const backTarget = isSettingsArea
    ? settingsOrigin
    : route.area === 'course'
      ? {
          path: courseOrigin?.path ?? '/library',
          label: courseOrigin?.label ?? 'Library',
        }
      : { path: '/', label: 'Home' }

  const searchMode =
    route.cleanPath === '/library'
      ? 'library'
      : isAdd
        ? 'add'
        : 'global'

  if (isCreateArea) {
    return <CreatePhoneBar route={route} onNavigate={onNavigate} menu={menu} />
  }

  return (
    <div
      className="sx-phone-header-shell"
      data-testid="phone-top-bar"
      data-is-add={isAdd ? 'true' : undefined}
    >
      <header className="sx-phone-top-bar">
        {isPrimaryTop ? (
          <>
            <SyntaxMark
              channel={channel}
              targetPath={logoTargetPath}
              onNavigate={onNavigate}
              compact={true}
            />
            <div
              className="sx-phone-search-slot"
              data-search-away={route.cleanPath === '/library' || route.cleanPath === '/installed' || undefined}
            >
              <SearchField
                inputRef={searchRef}
                value={searchValue}
                onChange={onSearchChange}
                mode={searchMode}
                showShortcutHint={false}
                onNavigate={onNavigate}
                globalOpenSignal={globalSearchSignal}
                focusSignal={phoneFocusSignal}
                collapsibleOnPhone={true}
                onLibraryKeyAction={onLibrarySearchKey}
                searchContext={searchContext}
              />
            </div>
            {menu && (
              <SiteMenu {...menu} onNavigate={onNavigate} path={route.cleanPath} placement="phone" />
            )}
            <Slot id="frame.bar.end@1" model={{}} className="sx-bar-end-slot" />
            <PhoneProfileButton
              account={account}
              isDemo={isDemo}
              showSema={menu?.showSema ?? true}
              shape={semaShape}
              expression={semaExpression}
              reducedMotion={reducedMotion}
              active={profileTabOf(route.cleanPath) !== null}
              onNavigate={onNavigate}
            />
          </>
        ) : (
          <>
            <IconButton
              className="sx-phone-back-btn"
              aria-label={`Back to ${backTarget.label}`}
              onClick={() => {
                if (route.area === 'course' && onCourseBack) {
                  onCourseBack()
                  return
                }
                onNavigate(backTarget.path)
              }}
            >
              <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
            </IconButton>

            {isAdd ? (
              <div className="sx-phone-search-slot">
                <SearchField
                  inputRef={searchRef}
                  value={searchValue}
                  onChange={onSearchChange}
                  mode="add"
                  showShortcutHint={false}
                  onNavigate={onNavigate}
                  globalOpenSignal={globalSearchSignal}
                  focusSignal={phoneFocusSignal}
                  searchContext={searchContext}
                />
              </div>
            ) : (
              <span className="sx-phone-top-title">{route.screenTitle}</span>
            )}

            {route.area === 'course' && (
              <div className="sx-phone-search-slot">
                <SearchField
                  inputRef={searchRef}
                  value={searchValue}
                  onChange={onSearchChange}
                  mode="global"
                  showShortcutHint={false}
                  onNavigate={onNavigate}
                  globalOpenSignal={globalSearchSignal}
                  focusSignal={phoneFocusSignal}
                  collapsibleOnPhone={true}
                  searchContext={searchContext}
                />
              </div>
            )}
          </>
        )}
      </header>

    </div>
  )
})

function PhoneProfileButton({
  account,
  isDemo,
  showSema,
  shape,
  expression,
  reducedMotion,
  active,
  onNavigate,
}: {
  account: SiteAccount | null
  isDemo: boolean
  showSema: boolean
  shape: SemaShapeName
  expression: SemaExpressionName
  reducedMotion: boolean
  active: boolean
  onNavigate: (path: string) => void
}) {
  const signedOut = !account && !isDemo
  const initial = account?.displayName?.trim().charAt(0).toUpperCase() || null
  return (
    <a
      href="#/profile"
      className="sx-profile-btn sx-phone-profile-btn"
      aria-label={isDemo ? 'Profile, demo account' : account ? 'Profile' : 'Profile, sign in'}
      aria-current={active ? 'page' : undefined}
      data-active={active || undefined}
      data-testid="phone-profile-button"
      onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        onNavigate('/profile')
      }}
    >
      {signedOut ? (
        <>
          <User size={19} strokeWidth={1.85} aria-hidden="true" className="sx-profile-signed-out-icon" />
          <span className="sx-profile-sign-in-dot" aria-hidden="true" />
        </>
      ) : account?.avatarUrl ? (
        <img src={account.avatarUrl} alt="" className="sx-profile-avatar" />
      ) : showSema ? (
        <ProfileButtonSema reducedMotion={reducedMotion} shape={shape} expression={expression} />
      ) : initial ? (
        <span className="sx-profile-initial" aria-hidden="true">{initial}</span>
      ) : (
        <User size={18} strokeWidth={1.85} aria-hidden="true" />
      )}
    </a>
  )
}

/** Where the phone bar's pill sits: a tab, the Installed pill, or nothing. */
type PhoneBarKey = 'home' | 'library' | 'installed' | `school:${string}`

function keyOfPath(path: string | null): PhoneBarKey | null {
  if (!path) return null
  const clean = path.split('?')[0] ?? path
  if (clean === '/' || clean === '/welcome') return 'home'
  if (clean === '/library') return 'library'
  if (clean === '/installed' || clean === '/others') return 'installed'
  const school = /^\/school\/([^/]+)/.exec(clean)
  if (school) return `school:${decodeURIComponent(school[1]!)}`
  return null
}

/**
 * The phone's bottom bar (AGREED.md R2): it never scrolls. Home and the school tab with its full
 * name, then Installed as its own pill after a gap. Profile lives in the top bar. With two or more
 * schools each school tab shows its crest and the short name the school set, never a cut name.
 * It slides away inside the lesson player and while the keyboard is up.
 */
export const PhoneBottomBar = memo(function PhoneBottomBar({
  route,
  settingsOrigin,
  hidden,
  onNavigate,
  onTabScrollTop,
  pendingPath: controlledPendingPath,
  onTabGo,
}: PhoneBottomBarProps) {
  const localIntent = useTabIntent(route.cleanPath, onNavigate)
  const pendingPath = onTabGo ? (controlledPendingPath ?? null) : localIntent.pendingPath
  const go = onTabGo ?? localIntent.go
  const student = useStudentState()
  const openLesson = useOpenLesson()
  const reducedMotion = useReducedMotion() ?? false
  const joinedSchools = getJoinedSchools(student)
  const isSchoolMode = student.mode === 'school' && joinedSchools.length > 0
  const rowRef = useRef<HTMLDivElement>(null)

  // Enable the pill's CSS transform transition only after the first paint so
  // landing directly on a tab never slides in from the first one.
  const [pillReady, setPillReady] = useState(false)
  useEffect(() => {
    if (typeof requestAnimationFrame !== 'function') {
      setPillReady(true)
      return
    }
    const frame = requestAnimationFrame(() => setPillReady(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  const tabs: Array<{ key: PhoneBarKey; label: string; path: string; school?: DemoSchool }> = isSchoolMode
    ? [
        { key: 'home', label: 'Home', path: '/' },
        ...joinedSchools.map(school => ({
          key: `school:${school.id}` as PhoneBarKey,
          label: joinedSchools.length > 1 ? school.shortName ?? school.name : school.name,
          path: `/school/${encodeURIComponent(school.id)}`,
          school,
        })),
      ]
    : [
        { key: 'home', label: 'Home', path: '/' },
        { key: 'library', label: 'Library', path: '/library' },
      ]

  const inSettingsArea = route.area === 'settings'
  const inCreate = route.area === 'create'
  const onBubbleLesson = Boolean(openLesson && route.courseId === openLesson.courseId && (route.area === 'course' || route.area === 'lesson'))
  const bubbleParent: PhoneBarKey | null = openLesson
    ? isSchoolMode
      ? (openLesson.parent === 'library' ? 'installed' : openLesson.parent)
      : 'library'
    : null
  const routeKey: PhoneBarKey | null = route.isNotHere
    ? null
    : onBubbleLesson
      ? bubbleParent
      : inSettingsArea
        ? keyOfPath(settingsOrigin.path)
        : keyOfPath(route.cleanPath) ?? (route.schoolId ? `school:${route.schoolId}` : null)
  const activeKey: PhoneBarKey | null = inCreate ? null : keyOfPath(pendingPath) ?? routeKey
  const activeIndex = tabs.findIndex(tab => tab.key === activeKey)
  const isInstalledActive = isSchoolMode && activeKey === 'installed'

  const dockSwap = reducedMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.12 } }
    : {
        initial: { opacity: 0, y: 28 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: 28 },
        transition: { duration: 0.24, ease: [0.2, 0.8, 0.2, 1] as const },
      }

  return (
    <div className="sx-phone-bottom-dock" data-testid="phone-bottom-bar" data-hidden={hidden || undefined} aria-hidden={hidden || undefined} inert={hidden || undefined}>
      <div className="sx-phone-bottom-fade" aria-hidden="true" />
      <Part
        id="frame.phone-nav@1"
        model={{ route, onNavigate, isPhone: true }}
        className="sx-part-token-scope"
      >
        <AnimatePresence initial={false} mode="popLayout">
        {inSettingsArea ? (
          // Settings swaps the tab bar for its own sections (EXPERIENCE.md 9.1); Back swaps them back.
          <m.div key="settings" className="sx-phone-settings-dock" data-testid="phone-settings-dock" {...dockSwap}>
            <SettingsTabs active={route.settingsTab} onNavigate={onNavigate} />
          </m.div>
        ) : (
        <m.div key="main" ref={rowRef} className={`sx-phone-bottom-row${isSchoolMode ? ' has-others' : ''}`} {...dockSwap}>
          <nav
            className="sx-phone-bottom-bar"
            aria-label="Main"
            onKeyDown={handleTabArrowKeys}
            style={{ '--sx-tab-count': tabs.length } as CSSProperties}
          >
            {activeIndex >= 0 && (
              <span
                className="sx-phone-tab-pill"
                data-testid="phone-active-pill"
                data-ready={pillReady ? 'true' : undefined}
                data-pill-index={activeIndex}
                aria-hidden="true"
                style={{ '--sx-pill-index': activeIndex } as CSSProperties}
              />
            )}
            {tabs.map(tab => {
              const active = activeKey === tab.key
              const Icon = tab.key === 'home' ? HomeTabIcon : LibraryTabIcon
              return (
                <a
                  key={tab.key}
                  href={`#${tab.path}`}
                  data-nav-tab={tab.key === 'home' || tab.key === 'library' ? tab.key : 'library'}
                  data-bar-key={tab.key}
                  data-active={active || undefined}
                  aria-current={active && !inSettingsArea && !onBubbleLesson ? 'page' : undefined}
                  aria-label={tab.school && tab.label !== tab.school.name ? tab.school.name : undefined}
                  className="sx-phone-tab"
                  onClick={event => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                    event.preventDefault()
                    go(tab.path, onTabScrollTop)
                  }}
                >
                  <span className="sx-phone-tab-content">
                    <span className="sx-phone-tab-icon" aria-hidden="true">
                      {tab.school ? <SchoolCrest school={tab.school} size={20} /> : <Icon filled={active} />}
                    </span>
                    <span className="sx-phone-tab-label" data-full={tab.school ? 'true' : undefined}>{tab.label}</span>
                  </span>
                </a>
              )
            })}
          </nav>

          {isSchoolMode && (
            <a
              href="#/installed"
              className="sx-phone-others-bubble"
              data-testid="phone-installed-bubble"
              data-bar-key="installed"
              data-active={isInstalledActive ? 'true' : undefined}
              aria-current={isInstalledActive && !onBubbleLesson ? 'page' : undefined}
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                go('/installed', onTabScrollTop)
              }}
            >
              Installed
            </a>
          )}

          <PhoneLessonBubble
            rowRef={rowRef}
            // On the lesson itself the top bar already names it, and its own bottom bar needs the room.
            lesson={onBubbleLesson ? null : openLesson}
            parentKey={bubbleParent}
            active={onBubbleLesson}
            reducedMotion={reducedMotion}
            onOpen={path => go(path, onTabScrollTop)}
            onClose={() => {
              if (!openLesson) return
              const back = openLesson.closePath
              closeOpenLesson('closed', onBubbleLesson)
              if (onBubbleLesson) go(back, onTabScrollTop)
            }}
          />
        </m.div>
        )}
        </AnimatePresence>
      </Part>
    </div>
  )
})

/**
 * The lesson bubble on a phone (designer-o.md 7.3): a floating pill above the bar, joined by a short
 * stem to the tab it belongs to, so it never pushes a tab off screen. Its × is always there.
 */
function PhoneLessonBubble({
  rowRef,
  lesson,
  parentKey,
  active,
  reducedMotion,
  onOpen,
  onClose,
}: {
  rowRef: RefObject<HTMLDivElement | null>
  lesson: OpenLesson | null
  parentKey: string | null
  active: boolean
  reducedMotion: boolean
  onOpen: (path: string) => void
  onClose: () => void
}) {
  const bubbleRef = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<{ left: number; stem: number } | null>(null)
  useLayoutEffect(() => {
    const row = rowRef.current
    if (!row || !lesson || !parentKey) return
    const measure = () => {
      const parent = Array.from(row.querySelectorAll<HTMLElement>("[data-bar-key]")).find(el => el.dataset.barKey === parentKey)
      const bubble = bubbleRef.current
      if (!parent || !bubble) return
      const rowBox = row.getBoundingClientRect()
      const box = parent.getBoundingClientRect()
      const anchor = box.left - rowBox.left + box.width / 2
      // offsetWidth ignores the grow-in scale, so the place is right from the first frame.
      const width = bubble.offsetWidth
      const left = Math.max(0, Math.min(rowBox.width - width, anchor - width / 2))
      setPlace(prev => (prev && prev.left === left && prev.stem === anchor - left ? prev : { left, stem: anchor - left }))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(row)
    if (bubbleRef.current) observer.observe(bubbleRef.current)
    return () => observer.disconnect()
  }, [rowRef, lesson, parentKey])

  const pair = lesson?.hue ? COURSE_HUE_LINE_COLORS[lesson.hue] : null
  const path = lesson ? `/course/${encodeURIComponent(lesson.courseId)}` : ''
  return (
    <AnimatePresence initial={false}>
      {lesson && (
        <m.div
          key={lesson.courseId}
          className="sx-phone-lesson-bubble"
          data-testid="phone-lesson-bubble"
          data-active={active || undefined}
          ref={bubbleRef}
          style={{ left: place ? place.left : 0, '--stem': place ? `${place.stem}px` : '50%', transformOrigin: place ? `${place.stem}px 100%` : '50% 100%', visibility: place ? undefined : 'hidden' } as CSSProperties}
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.4, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.4, y: 18 }}
          transition={reducedMotion ? { duration: 0.12 } : { type: 'spring', stiffness: 520, damping: 30, mass: 0.8 }}
        >
          <a
            href={`#${path}`}
            className="sx-phone-lesson-link"
            aria-current={active ? 'page' : undefined}
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onOpen(path)
            }}
          >
            {pair && (
              <span className="sx-tab-course-dot" aria-hidden="true" style={{ '--dot-l': pair.light, '--dot-d': pair.dark } as CSSProperties} />
            )}
            <span className="sx-phone-lesson-name">{lesson.name}</span>
          </a>
          <button type="button" className="sx-phone-lesson-close" aria-label={`Close ${lesson.name}`} data-testid="phone-lesson-close" onClick={onClose}>
            <X size={15} strokeWidth={2.5} aria-hidden="true" />
          </button>
          <span className="sx-phone-lesson-stem" aria-hidden="true" />
        </m.div>
      )}
    </AnimatePresence>
  )
}
