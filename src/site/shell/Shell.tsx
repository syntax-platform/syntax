import { useEffect, useRef, type ReactNode, useState } from 'react'
import type { SiteAccount } from '../account'
import type { SiteSearchContext } from '../components/SearchField'
import type { SyntaxChannel } from '../core/channel'
import type { ProfileMenuModel } from '../frame/ProfileMenu'
import type { RouteState } from '../frame/routeState'
import { SitePageErrorBoundary, SiteStatusStrips } from '../frame/SiteFrame'
import type { SiteMenuModel } from '../frame/SiteMenu'
import { useStillPage } from '../frame/useStillPage'
import { SiteToaster } from '../notice/SiteToaster'
import { ModStatusBar } from '../slots/Part'
import { WhatsNew } from '../whatsNew/WhatsNew'
import { LessonCover } from './LessonCover'
import { ShellBar } from './ShellBar'
import { ShellHome } from './ShellHome'
import '../frame/frame.css'
import './shell.css'

export interface ShellProps {
  route: RouteState
  account: SiteAccount | null
  channel: SyntaxChannel
  menu: SiteMenuModel
  profileMenu: ProfileMenuModel
  searchValue: string
  onSearchChange: (next: string) => void
  searchSignal?: number
  searchContext?: SiteSearchContext
  startedWithoutExtensions?: boolean
  onNavigate: (path: string) => void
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
 * The full-screen Syntax (Labs: New Library). There are no tabs: Home is one screen with the S and its keys, every other
 * place is entered from there or from the menus at the top, and a lesson has the window to itself. The page under
 * Home stays mounted, so the Library is where it was left.
 */
export function Shell({
  route,
  account,
  channel,
  menu,
  profileMenu,
  searchValue,
  onSearchChange,
  searchSignal,
  searchContext,
  startedWithoutExtensions = false,
  onNavigate,
  onRetryError,
  children,
}: ShellProps) {
  const searchRef = useRef<HTMLInputElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  useStillPage()
  const alone = hasWindowToItself(route)
  const home = route.cleanPath === '/'
  const stage = route.cleanPath === '/library'
  const place = alone ? 'alone' : home ? 'home' : stage ? 'stage' : 'page'

  useEffect(() => {
    if (alone) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      const command = (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k'
      if (command || (event.key === '/' && !isTyping(event.target))) {
        const field = document.querySelector<HTMLInputElement>('[data-testid="library-search"]')
        const target = stage ? field : searchRef.current
        if (!target) return
        event.preventDefault()
        target.focus()
        target.select()
        return
      }
      // Escape goes Home from any page, unless something open or being typed in takes it first.
      if (event.key !== 'Escape' || home || isTyping(event.target)) return
      if (document.querySelector('[role="dialog"], [role="menu"]')) return
      event.preventDefault()
      onNavigate('/')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [alone, home, stage, onNavigate])

  return (
    <div className="sx-site-root sx-shell" data-place={place} data-menu={menuOpen || undefined} data-testid="shell">
      {!alone && (
        <a href="#site-main-content" className="sx-skip-link">
          Skip to content
        </a>
      )}
      {!alone && (
        <ShellBar
          route={route}
          account={account}
          menu={menu}
          profileMenu={profileMenu}
          searchRef={searchRef}
          searchValue={searchValue}
          onSearchChange={onSearchChange}
          searchSignal={searchSignal}
          searchContext={searchContext}
          menuOpen={menuOpen}
          onMenuOpen={setMenuOpen}
          onNavigate={onNavigate}
        />
      )}
      {!alone && <SiteStatusStrips startedWithoutExtensions={startedWithoutExtensions} onNavigate={onNavigate} />}

      <main
        id="site-main-content"
        tabIndex={-1}
        className={
          alone
            ? 'sx-site-main-fullscreen'
            : route.area === 'course'
              ? 'sx-site-main sx-site-main-course'
              : stage
                ? 'sx-site-main sx-site-main-stage'
                : 'sx-site-main'
        }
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

      <ShellHome open={home} signedIn={Boolean(account)} onNavigate={onNavigate} />
      {!alone && <SiteToaster />}
      {!alone && <WhatsNew mayOpenNow={home || stage} />}
      <LessonCover />
    </div>
  )
}
