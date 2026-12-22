import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from 'react'
import type { SiteAccount } from '../account'
import type { SyntaxChannel } from '../core/channel'
import { logError, logInfo, logWarn } from '../core/log'
import { ErrorScreen } from '../components/ErrorScreen'
import type { SiteSearchContext } from '../components/SearchField'
import { SiteToaster } from '../notice/SiteToaster'
import { WhatsNew } from '../whatsNew/WhatsNew'
import { ModStatusBar } from '../slots/Part'
import { DesktopBar } from './DesktopBar'
import type { SiteMenuModel } from './SiteMenu'
import type { ProfileMenuModel } from './ProfileMenu'
import { PhoneBottomBar, PhoneTopBar } from './PhoneFrame'
import { isSettingsAreaPath, type CourseOrigin, type RouteState, type SettingsOrigin } from './routeState'
import { useTabIntent } from './tabIntent'
import { useLessonTab } from './lessonTab'
import { useStillPage } from './useStillPage'
import { useCompactBar } from './useCompactBar'
import './frame.css'

interface SitePageErrorBoundaryProps {
  resetKey: string
  channel: SyntaxChannel
  isHome?: boolean
  onRetry?: () => void
  onGoHome: () => void
  onOpenLibrary: () => void
  children: ReactNode
}

interface SitePageErrorBoundaryState {
  error: Error | null
  componentStack: string | null
}

export class SitePageErrorBoundary extends Component<
  SitePageErrorBoundaryProps,
  SitePageErrorBoundaryState
> {
  state: SitePageErrorBoundaryState = { error: null, componentStack: null }

  static getDerivedStateFromError(error: Error): Partial<SitePageErrorBoundaryState> {
    return { error }
  }

  componentDidUpdate(prevProps: SitePageErrorBoundaryProps): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null, componentStack: null })
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    const componentStack = info.componentStack?.trim() ?? null
    this.setState({ componentStack })
    logError('frame', 'frame.screen_error', 'A screen failed to render inside the site frame.', {
      pageKey: this.props.resetKey,
      error: error.message,
      stack: error.stack,
      componentStack: componentStack?.slice(0, 600),
    })
  }

  private handleRetry = () => {
    this.props.onRetry?.()
    this.setState({ error: null, componentStack: null })
  }

  render(): ReactNode {
    if (this.state.error) {
      if (this.props.isHome) {
        return (
          <ErrorScreen
            heading="Home didn't load"
            error={this.state.error}
            componentStack={this.state.componentStack}
            channel={this.props.channel}
            primaryLabel="Try Again"
            onPrimary={this.handleRetry}
            secondaryLabel="Open Your Library"
            onSecondary={this.props.onOpenLibrary}
            testId="page-error-state"
          />
        )
      }
      return (
        <ErrorScreen
          heading="This screen didn't load"
          copy="The rest of Syntax still works. Try loading this screen again or go back to Home."
          error={this.state.error}
          componentStack={this.state.componentStack}
          channel={this.props.channel}
          primaryLabel="Try Again"
          onPrimary={this.handleRetry}
          secondaryLabel="Go Home"
          onSecondary={this.props.onGoHome}
          testId="page-error-state"
        />
      )
    }

    return this.props.children
  }
}

export interface SiteFrameProps {
  route: RouteState
  settingsOrigin: SettingsOrigin
  courseOrigin?: CourseOrigin
  onCourseBack?: () => void
  isFullscreenLesson: boolean
  searchValue: string
  onSearchChange: (next: string) => void
  onNavigate: (path: string) => void
  /** Called when Search or the Menu in a top bar, not a page under a tab, leads into the settings area. */
  onSettingsEntryWithoutTab?: () => void
  account: SiteAccount | null
  channel: SyntaxChannel
  logoTargetPath: string
  startedWithoutExtensions?: boolean
  globalSearchSignal?: number
  onLibrarySearchKey?: (action: 'enter' | 'down') => void
  searchContext?: SiteSearchContext
  menu?: SiteMenuModel
  profileMenu?: ProfileMenuModel
  onTabScrollTop?: () => void
  onRetryError?: () => void
  children: ReactNode
}

function isEditableLessonTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(target.closest('.sx-fullscreen-lesson-layer') || target.closest('[data-lesson-answer]'))
}

function isPhoneViewport(): boolean {
  if (typeof window === 'undefined') return false
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(max-width: 639px)').matches
  }
  return window.innerWidth < 640
}

/** The lines under the bar that say something is off: no connection, or Syntax started without its tools. */
export function SiteStatusStrips({ startedWithoutExtensions, onNavigate }: { startedWithoutExtensions: boolean; onNavigate: (path: string) => void }) {
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  )

  // Online / offline status strip with structured logging
  useEffect(() => {
    const handleOffline = () => {
      setIsOffline(true)
      logWarn('network', 'network.offline', 'Connection lost. Courses on this device still work.')
    }
    const handleOnline = () => {
      setIsOffline(false)
      logInfo('network', 'network.online', 'Connection restored.')
    }
    window.addEventListener('offline', handleOffline)
    window.addEventListener('online', handleOnline)
    return () => {
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('online', handleOnline)
    }
  }, [])

  return (
    <>
      {isOffline && (
        <div className="sx-status-strip" role="status" data-testid="offline-strip">
          <div className="sx-status-strip-inner">
            <span>You&apos;re offline. Courses on this device still work.</span>
          </div>
        </div>
      )}

      {startedWithoutExtensions && (
        <div className="sx-status-strip" role="status" data-testid="safe-mode-strip">
          <div className="sx-status-strip-inner">
            <span>Syntax couldn&apos;t start with your tools, so it started without them.</span>
            <a
              href="/settings/courses"
              className="sx-status-strip-action"
              onClick={event => {
                event.preventDefault()
                onNavigate('/settings/courses')
              }}
            >
              See Your Courses
            </a>
          </div>
        </div>
      )}
    </>
  )
}

export function SiteFrame({
  route,
  settingsOrigin,
  courseOrigin,
  onCourseBack,
  isFullscreenLesson,
  searchValue,
  onSearchChange,
  onNavigate,
  onSettingsEntryWithoutTab,
  account,
  channel,
  logoTargetPath,
  startedWithoutExtensions = false,
  globalSearchSignal,
  onLibrarySearchKey,
  searchContext,
  menu,
  profileMenu,
  onTabScrollTop,
  onRetryError,
  children,
}: SiteFrameProps) {
  const deskSearchRef = useRef<HTMLInputElement>(null)
  const phoneSearchRef = useRef<HTMLInputElement>(null)
  const { pendingPath, go: goTab } = useTabIntent(route.cleanPath, onNavigate)

  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [phoneFocusSignal, setPhoneFocusSignal] = useState(0)
  const [deskFocusSignal, setDeskFocusSignal] = useState(0)
  useStillPage()
  useCompactBar()

  // A lesson, Create's workspace, and the OAuth connect screen fill the screen with no site frame around them.
  const hideFrame =
    route.area === 'lesson' ||
    isFullscreenLesson ||
    route.cleanPath.startsWith('/create/edit/') ||
    route.cleanPath === '/connect'
  const lesson = useLessonTab(route)

  // Global Ctrl+K / Cmd+K and / focus search outside lessons
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (hideFrame || event.defaultPrevented) return
      const isCmdK = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k'
      const isSlash = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && event.key === '/'
      if (!isCmdK && !isSlash) return
      if (isEditableLessonTarget(event.target)) return
      if (event.target instanceof Element && event.target.closest('[role="dialog"], [role="menu"]')) return

      event.preventDefault()
      if (route.settingsTab === 'community') {
        const communitySearch = document.querySelector<HTMLInputElement>('[data-testid="community-search"]')
        if (communitySearch) {
          communitySearch.focus()
          communitySearch.select()
          return
        }
      }
      if (isPhoneViewport()) {
        setPhoneFocusSignal(s => s + 1)
        return
      }
      setDeskFocusSignal(s => s + 1)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [hideFrame, route.settingsTab])

  // Hide phone bottom bar when the virtual keyboard is open
  useEffect(() => {
    if (typeof window === 'undefined') return

    const updateKeyboardState = () => {
      if (!isPhoneViewport()) {
        setKeyboardOpen(false)
        return
      }
      const active = document.activeElement
      const isTextFocus =
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        (active instanceof HTMLElement && active.isContentEditable)

      const vv = window.visualViewport
      // A page zoomed in with two fingers shows less of itself too; only the keyboard takes room on the screen.
      const viewportShrunk = vv ? window.innerHeight - vv.height * vv.scale > 150 : false
      setKeyboardOpen(Boolean(isTextFocus && viewportShrunk))
    }

    const vv = window.visualViewport
    vv?.addEventListener('resize', updateKeyboardState)
    window.addEventListener('focusin', updateKeyboardState)
    window.addEventListener('focusout', updateKeyboardState)
    return () => {
      vv?.removeEventListener('resize', updateKeyboardState)
      window.removeEventListener('focusin', updateKeyboardState)
      window.removeEventListener('focusout', updateKeyboardState)
    }
  }, [])

  const scrollToTop = useCallback(() => {
    if (onTabScrollTop) {
      onTabScrollTop()
      return
    }
    if (typeof window === 'undefined') return
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
  }, [onTabScrollTop])

  // The top bars hold only Search and the Menu as ways into the settings area,
  // so a move there from a bar was not led by a tab (map 5).
  const routeArea = route.area
  const barNavigate = useCallback(
    (path: string) => {
      if (routeArea !== 'settings' && isSettingsAreaPath(path)) {
        onSettingsEntryWithoutTab?.()
      }
      onNavigate(path)
    },
    [routeArea, onNavigate, onSettingsEntryWithoutTab],
  )

  // One phone bar for both branches, so entering the lesson player slides it away instead of cutting it.
  const phoneBar = (
    <PhoneBottomBar
      key="phone-bottom-bar"
      route={route}
      lesson={lesson}
      hidden={keyboardOpen || hideFrame}
      onNavigate={onNavigate}
      onTabScrollTop={scrollToTop}
      pendingPath={pendingPath}
      onTabGo={goTab}
    />
  )

  if (hideFrame) {
    return (
      <>
      <div className="sx-site-root sx-site-fullscreen" data-testid="site-frame-fullscreen">
        <main id="site-main-content" tabIndex={-1} className="sx-site-main-fullscreen">
          <SitePageErrorBoundary
            resetKey={route.pageKey}
            channel={channel}
            isHome={route.cleanPath === '/'}
            onRetry={onRetryError}
            onGoHome={() => onNavigate('/')}
            onOpenLibrary={() => onNavigate('/library')}
          >
            {children}
          </SitePageErrorBoundary>
        </main>
      </div>
      {phoneBar}
      </>
    )
  }

  const isLegacyCourse = route.area === 'course'
  const isFullLesson = route.area === 'lesson'

  return (
    <>
    <div
      className="sx-site-root"
      data-testid="site-frame"
    >
      <a
        href="#site-main-content"
        className="sx-skip-link"
        onClick={event => {
          const leadTarget = document.querySelector<HTMLElement>('[data-skip-target="true"]')
          if (leadTarget) {
            event.preventDefault()
            leadTarget.focus()
          }
        }}
      >
        Skip to content
      </a>

      <DesktopBar
        route={route}
        lesson={lesson}
        searchRef={deskSearchRef}
        searchValue={searchValue}
        onSearchChange={onSearchChange}
        onNavigate={barNavigate}
        onTabScrollTop={scrollToTop}
        account={account}
        channel={channel}
        logoTargetPath={logoTargetPath}
        globalSearchSignal={globalSearchSignal}
        focusSignal={deskFocusSignal}
        onLibrarySearchKey={onLibrarySearchKey}
        searchContext={searchContext}
        menu={menu}
        profileMenu={profileMenu}
        pendingPath={pendingPath}
        onTabGo={goTab}
      />

      <PhoneTopBar
        route={route}
        settingsOrigin={settingsOrigin}
        courseOrigin={courseOrigin}
        onCourseBack={onCourseBack}
        searchRef={phoneSearchRef}
        searchValue={searchValue}
        onSearchChange={onSearchChange}
        onNavigate={barNavigate}
        channel={channel}
        logoTargetPath={logoTargetPath}
        globalSearchSignal={globalSearchSignal}
        phoneFocusSignal={phoneFocusSignal}
        onLibrarySearchKey={onLibrarySearchKey}
        searchContext={searchContext}
        menu={menu}
        account={account}
      />

      <SiteStatusStrips startedWithoutExtensions={startedWithoutExtensions} onNavigate={onNavigate} />

      <main
        id="site-main-content"
        tabIndex={-1}
        className={
          isFullLesson
            ? 'sx-site-main sx-site-main-lesson'
            : isLegacyCourse
              ? 'sx-site-main sx-site-main-course'
              : route.cleanPath === '/'
                ? 'sx-site-main sx-site-main-home'
                : route.cleanPath === '/library'
                  ? 'sx-site-main sx-site-main-fit'
                  : 'sx-site-main'
        }
      >
        <ModStatusBar hideSafeModeNotice={startedWithoutExtensions} />
        <SitePageErrorBoundary
          resetKey={route.pageKey}
          channel={channel}
          isHome={route.cleanPath === '/'}
          onRetry={onRetryError}
          onGoHome={() => onNavigate('/')}
          onOpenLibrary={() => onNavigate('/library')}
        >
          <div className="sx-page-motion">{children}</div>
        </SitePageErrorBoundary>
      </main>

      <SiteToaster />
      <WhatsNew mayOpenNow={route.area === 'main' && (route.cleanPath === '/' || route.cleanPath === '/library')} />
    </div>
    {phoneBar}
    </>
  )
}
