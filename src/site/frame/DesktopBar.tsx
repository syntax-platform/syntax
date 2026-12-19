import { memo, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { AnimatePresence, useReducedMotion } from 'framer-motion'
import { User } from 'lucide-react'
import type { SiteAccount } from '../account'
import { useAccountMode } from '../account/accountState'
import type { SyntaxChannel } from '../core/channel'
import { SearchField, type SiteSearchContext } from '../components/SearchField'
import { SyntaxMark } from '../components/SyntaxMark'
import { Part, Slot } from '../slots/Part'
import { profileTabOf, type RouteState } from './routeState'
import type { LessonTab } from './lessonTab'
import { SiteMenu, type SiteMenuModel } from './SiteMenu'
import { CreateOpenButton } from '../create/CreateOpenButton'
import { SUB_SITE_NAMES, SubSiteDeskNav, subSiteOf } from './SubSiteBar'
import { AiActivityButton } from '../ai/AiActivityButton'
import { ProfileMenu, type ProfileMenuModel } from './ProfileMenu'
import { useTabIntent } from './tabIntent'
import { DesktopMainNav } from './DesktopMainNav'
import { usePhone } from '../ui/useMedia'
import { usePageVisible } from './pageVisibility'
import { useInView } from '../home/HomeSema'
import { Sema } from '../sema/Sema'
import { useGlance } from '../sema/useGlance'
import type { SemaExpressionName, SemaShapeName } from '../sema/bloub'
import { lookAtForGaze, type SemaCue } from '../sema/pixel/profileSemaEngine'
import { DEFAULT_SEMA_EXPRESSION, DEFAULT_SEMA_SHAPE } from '../settings/settingsModel'

export interface DesktopBarProps {
  route: RouteState
  lesson?: LessonTab | null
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

export const DesktopBar = memo(function DesktopBar({
  route,
  lesson = null,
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
  const isPhone = usePhone()
  const subSite = subSiteOf(route)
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
            label={subSite ? SUB_SITE_NAMES[subSite] : undefined}
          />

          <Part
            id="frame.nav@1"
            model={{ route, onNavigate, isPhone: false }}
            className="sx-part-token-scope"
          >
            <div className="sx-desk-nav-stage">
            <AnimatePresence mode="wait" initial={false}>
              {subSite ? (
                <SubSiteDeskNav key={`desk-${subSite}-nav`} site={subSite} route={route} onNavigate={onNavigate} />
              ) : (
                <DesktopMainNav
                  key="desk-main-nav"
                  route={route}
                  lesson={lesson}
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
          // The Library and Community have their own search, so the bar's search steps aside there.
          data-search-away={route.cleanPath === '/library' || subSite === 'community' || undefined}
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

          {subSite !== 'create' && <CreateOpenButton />}
          <AiActivityButton onNavigate={onNavigate} />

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
                form={subSite === 'create' || route.cleanPath === '/profile' || route.cleanPath.startsWith('/profile/') ? 'compact' : 'card'}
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
