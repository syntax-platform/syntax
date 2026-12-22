import { useEffect, useRef, type ReactNode, useState } from 'react'
import type { SiteAccount } from '../account'
import type { SiteSearchContext } from '../components/SearchField'
import type { SyntaxChannel } from '../core/channel'
import type { ProfileMenuModel } from '../frame/ProfileMenu'
import type { RouteState } from '../frame/routeState'
import { SitePageErrorBoundary } from '../frame/PageError'
import { SiteStatusStrips } from '../frame/StatusStrips'
import { useStillPage } from '../frame/useStillPage'
import { Home } from '../home/Home'
import { SiteToaster } from '../notice/SiteToaster'
import { ModStatusBar } from '../slots/Part'
import { WhatsNew } from '../whatsNew/WhatsNew'
import { LessonCover } from './LessonCover'
import { usePageUnder, type NavigateOptions } from './place'
import { ShellBar } from './ShellBar'
import type { ShellMenuModel } from './ShellMenu'
import { World } from './World'
import '../frame/frame.css'
import './shell.css'

export interface ShellProps {
  route: RouteState
  account: SiteAccount | null
  firstName: string | null
  channel: SyntaxChannel
  menu: ShellMenuModel
  profileMenu: ProfileMenuModel
  searchValue: string
  onSearchChange: (next: string) => void
  searchContext?: SiteSearchContext
  startedWithoutExtensions?: boolean
  onNavigate: (path: string, options?: NavigateOptions) => void
  /** To where you came from, or to the page above this one. */
  onBack: () => void
  onRetryError?: () => void
  children: ReactNode
}

/** A lesson, Create's workspace and the connect screen have the whole window to themselves. */
export function hasWindowToItself(route: Pick<RouteState, 'area' | 'cleanPath'>): boolean {
  return route.area === 'lesson' || route.cleanPath.startsWith('/create/edit/') || route.cleanPath === '/connect'
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

/**
 * Everything on screen that is not a page: the landscape behind it all, the bar, Home, and the way in and out of a lesson.
 * There are no tabs. Home is where every other place is entered from, and the S in the bar leads back to it. The page
 * under Home stays mounted, so the Library is where it was left.
 */
export function Shell({
  route,
  account,
  firstName,
  channel,
  menu,
  profileMenu,
  searchValue,
  onSearchChange,
  searchContext,
  startedWithoutExtensions = false,
  onNavigate,
  onBack,
  onRetryError,
  children,
}: ShellProps) {
  const searchRef = useRef<HTMLInputElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  useStillPage()
  const alone = hasWindowToItself(route)
  const home = route.cleanPath === '/'
  const library = route.cleanPath === '/library'
  // The page under Home, while its ground is still on its way down.
  const under = usePageUnder()
  const place = alone ? 'alone' : home ? 'home' : library ? 'library' : 'page'
  const ground = home ? (under === '/library' ? 'library' : under ? 'page' : 'none') : place

  useEffect(() => {
    if (alone) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      const command = (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k'
      if (command || (event.key === '/' && !isTyping(event.target))) {
        const field = document.querySelector<HTMLInputElement>('[data-testid="library-search"]')
        const target = library ? field : searchRef.current
        if (!target) return
        event.preventDefault()
        target.focus()
        target.select()
        return
      }
      // Escape is the arrow in the bar on any page but Home, unless something open or being typed in takes it first.
      if (event.key !== 'Escape' || home || isTyping(event.target)) return
      if (document.querySelector('[role="dialog"], [role="menu"]')) return
      event.preventDefault()
      onBack()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [alone, home, library, onBack])

  return (
    <div className="sx-site-root sx-shell" data-place={place} data-ground={ground} data-menu={menuOpen || undefined} data-testid="shell">
      {!alone && (
        <a href="#site-main-content" className="sx-skip-link">
          Skip to content
        </a>
      )}
      <World live={home} />
      <div className="sx-ground" aria-hidden="true" />
      {!alone && (
        <ShellBar
          route={route}
          account={account}
          menu={menu}
          profileMenu={profileMenu}
          searchRef={searchRef}
          searchValue={searchValue}
          onSearchChange={onSearchChange}
          searchContext={searchContext}
          menuOpen={menuOpen}
          onMenuOpen={setMenuOpen}
          onNavigate={onNavigate}
          onBack={onBack}
        />
      )}
      {!alone && <SiteStatusStrips startedWithoutExtensions={startedWithoutExtensions} onNavigate={onNavigate} />}

      <main
        id="site-main-content"
        tabIndex={-1}
        inert={home || undefined}
        className={alone ? 'sx-site-main-fullscreen' : 'sx-site-main'}
      >
        {!alone && <ModStatusBar hideSafeModeNotice={startedWithoutExtensions} />}
        <SitePageErrorBoundary
          resetKey={route.pageKey}
          channel={channel}
          isHome={home}
          onRetry={onRetryError}
          onGoHome={() => onNavigate('/')}
          onOpenLibrary={() => onNavigate('/library')}
        >
          <div className="sx-page-motion">{children}</div>
        </SitePageErrorBoundary>
      </main>

      <Home open={home} signedIn={Boolean(account)} firstName={firstName} onNavigate={onNavigate} />
      {!alone && <SiteToaster />}
      {!alone && <WhatsNew mayOpenNow={home || library} />}
      <LessonCover />
    </div>
  )
}
