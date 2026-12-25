import { useEffect, useLayoutEffect, type ReactNode } from 'react'
import type { SiteAccount } from '../account'
import type { Doing } from '../search/useDoings'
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
import { openHome, useHomeOpen, usePageUnder, type NavigateOptions } from './place'
import { PLACES } from './placeList'
import { ShellBar } from './ShellBar'
import type { ShellMenuModel } from './ShellMenu'
import { usePageEscape } from '../core/escape'
import { paintStrip } from '../core/theme/colorMode'
import { quietFocus } from '../ui/quietFocus'
import { useMedia } from '../ui/useMedia'
import { HAND } from './hand'
import { Row } from './row/Row'
import { World } from './World'
import '../frame/frame.css'
import './shell.css'
import './sheet.css'

export interface ShellProps {
  route: RouteState
  account: SiteAccount | null
  firstName: string | null
  channel: SyntaxChannel
  menu: ShellMenuModel
  profileMenu: ProfileMenuModel
  doings: readonly Doing[]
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

/** What a page brings of its own: most a sheet from the bar down, What's New one that starts further down the sky. */
const groundOf = (path: string | null | undefined) => (!path ? 'none' : path === '/library' ? 'library' : path === '/whats-new' ? 'sky' : 'page')

/**
 * Everything on screen that is not a page: the sky behind it all, the bar, Home, and the way in and out of a lesson.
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
  doings,
  startedWithoutExtensions = false,
  onNavigate,
  onBack,
  onRetryError,
  children,
}: ShellProps) {
  useStillPage()
  const alone = hasWindowToItself(route)
  const home = route.cleanPath === '/'
  const hand = useMedia(HAND)
  const sky = home || !hand
  useLayoutEffect(() => paintStrip(sky ? 'sky' : 'page'), [sky])
  const library = route.cleanPath === '/library'
  // The page under Home, while its ground is still on its way down.
  const under = usePageUnder()
  const homeOpen = useHomeOpen()
  const place = alone ? 'alone' : home ? 'home' : library ? 'library' : 'page'
  const ground = alone ? 'alone' : groundOf(home ? under : route.cleanPath)

  // A page further in goes where its arrow goes, the places of the row to Home, and Home closes to the S.
  const row = PLACES.find(place => place.path === route.cleanPath)
  usePageEscape(alone || (home && !homeOpen) ? null : () => {
    if (home) {
      openHome(false)
      quietFocus(document.querySelector<HTMLElement>('.sx-home-mark'))
    } else if (row) {
      onNavigate('/', { open: true })
      quietFocus(document.querySelector<HTMLElement>(`[data-testid="place-${row.id}"]`))
    } else onBack()
  })

  useEffect(() => {
    if (alone) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if (event.key === '/' && !isTyping(event.target) && !event.metaKey && !event.ctrlKey) {
        event.preventDefault()
        // The Library has its own; everywhere else it is the one in the bar.
        const own = library && document.querySelector<HTMLInputElement>('[data-testid="library-search"]')
        if (own) own.focus()
        else document.querySelector<HTMLElement>('[data-testid="search-open"][aria-expanded="false"]')?.click()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [alone, library])

  return (
    <div className="sx-site-root sx-shell" data-place={place} data-ground={ground} data-testid="shell">
      {!alone && (
        <a href="#site-main-content" className="sx-skip-link">
          Skip to content
        </a>
      )}
      <World />
      {!alone && (
        <ShellBar
          route={route}
          account={account}
          menu={menu}
          profileMenu={profileMenu}
          doings={doings}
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
      {!alone && <Row path={route.cleanPath} open={homeOpen} account={account} onOpen={openHome} onNavigate={onNavigate} />}
      {!alone && <SiteToaster />}
      {!alone && <WhatsNew mayOpenNow={home || library} />}
      <LessonCover />
    </div>
  )
}
