import { useEffect, useRef } from 'react'
import type { SiteAccount } from '../account'
import { useAccountState } from '../account/accountState'
import { ProfileMenu, type ProfileMenuModel } from '../frame/ProfileMenu'
import { SyntaxWord } from '../components/SyntaxWord'
import type { RouteState } from '../frame/routeState'
import { YourPicture } from '../profile/YourPicture'
import { Search } from '../search/Search'
import type { Doing } from '../search/useDoings'
import { Slot } from '../slots/Part'
import { quietFocus } from '../ui/quietFocus'
import { useMedia } from '../ui/useMedia'
import { keepArrivalRoute } from '../welcome/returnPath'
import { BackArrow } from './BackArrow'
import { showAtEnd } from './barEnd'
import { HAND } from './hand'
import { openHome, useHomeOpen, type NavigateOptions } from './place'
import { PLACES } from './placeList'
import { ShellMenu, type ShellMenuModel } from './ShellMenu'

export interface ShellBarProps {
  route: RouteState
  account: SiteAccount | null
  menu: ShellMenuModel
  profileMenu: ProfileMenuModel
  doings: readonly Doing[]
  onNavigate: (path: string, options?: NavigateOptions) => void
  /** To where you came from, or to the page above this one. */
  onBack: () => void
}

/** What a page is called in the bar. */
function placeName(route: RouteState): string {
  if (route.cleanPath === '/settings/courses') return 'Your Courses'
  return route.screenTitle
}

/** The page on screen, and on Home the last one there was, whose part of the bar is still on its way out. */
function useLastPage(route: RouteState): RouteState | null {
  const last = useRef<RouteState | null>(null)
  if (route.cleanPath !== '/') last.current = route
  return last.current
}

/**
 * The name of Syntax, the same on every page. It leads to the very beginning: Home, closed to the S. The places of the row
 * have it alone: the marked name says where you are, and Create's steps have their own way back. Every page further in has
 * its own name beside it, which only says where you are.
 */
function Start({ route, onNavigate }: Pick<ShellBarProps, 'route' | 'onNavigate'>) {
  const open = useHomeOpen()
  const home = route.cleanPath === '/'
  const further = !home && !PLACES.some(place => place.path === route.cleanPath) && !route.cleanPath.startsWith('/create/connect')
  const last = useRef<RouteState | null>(null)
  if (further) last.current = route
  return (
    <div className="sx-shell-start" data-at={home && !open ? 'closed' : 'open'} inert={(home && !open) || undefined}>
      <a
        href="/"
        className="sx-shell-word sx-notch"
        data-line=""
        aria-label={home ? 'Syntax, Close Home' : 'Syntax'}
        title={home ? 'Close Home' : 'Start'}
        data-testid="shell-word"
        onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          if (!home) return onNavigate('/', { open: false })
          openHome(false)
          quietFocus(document.querySelector<HTMLElement>('.sx-home-mark'))
        }}
      >
        <SyntaxWord />
        <i className="sx-shell-edge" />
      </a>
      {last.current && (
        <span className="sx-shell-name" data-in={further ? undefined : ''} aria-hidden={!further || undefined}>
          <span>{placeName(last.current)}</span>
          <i className="sx-shell-edge" />
        </span>
      )}
    </div>
  )
}

/** The first pages, each from a tab or your picture's menu. Every other page was gone into from one of them, and has the way back. */
const TOPS: Record<string, string> = { '/library': 'Library', '/community': 'Community', '/create': 'Create', '/profile': 'Profile' }
const TOP_STEPS = /^\/(community\/(courses|bundles|makers)|create\/(courses|ai|connect)|profile\/[a-z]+)$/

/** In a hand: the name of the page, large, and before it the way back where there is one. Home and the places are under the thumb (row/Row.tsx), and every other place in your picture's menu. */
function HandStart({ route, onBack }: Pick<ShellBarProps, 'route' | 'onBack'>) {
  const home = route.cleanPath === '/'
  const page = useLastPage(route)
  if (!page) return null
  const path = page.cleanPath
  const top = TOPS[path] ?? (TOP_STEPS.test(path) ? TOPS[`/${path.split('/')[1]}`] : undefined)
  return (
    <div className="sx-hand-start" data-top={top ? '' : undefined} inert={home || undefined}>
      {!top && <BackArrow onBack={onBack} />}
      {/* What's New says its own name, as large as the sky. */}
      {path !== '/whats-new' && <span className="sx-hand-name" aria-hidden="true">{top ?? placeName(page)}</span>}
    </div>
  )
}

/** To the sign-in screen, and back to this page once signed in. */
function signInFrom(path: string, onNavigate: ShellBarProps['onNavigate']) {
  keepArrivalRoute(path)
  onNavigate('/')
}

/** At one end the name of Syntax, in the middle the row of places, at the other end search, the menu and you. */
export function ShellBar({
  route,
  account,
  menu,
  profileMenu,
  doings,
  onNavigate,
  onBack,
}: ShellBarProps) {
  const hand = useMedia(HAND)
  const { settled } = useAccountState()
  // Another page is another place: nothing stays open over it.
  useEffect(() => () => showAtEnd(null), [route.cleanPath])
  return (
    <header className="sx-shell-bar" data-testid="shell-bar" data-at={route.cleanPath === '/' ? 'home' : 'page'}>
      {hand ? <HandStart route={route} onBack={onBack} /> : <Start route={route} onNavigate={onNavigate} />}
      <div className="sx-shell-tools sx-notch">
        {account ? (
          <>
            <Search path={route.cleanPath} doings={doings} onNavigate={onNavigate} />
            <Slot id="frame.bar.end@1" model={{}} className="sx-bar-end-slot" />
            {!hand && <ShellMenu menu={menu} onNavigate={onNavigate} />}
            <ProfileMenu
              {...profileMenu}
              account={account}
              path={route.cleanPath}
              onNavigate={onNavigate}
              ariaLabel={hand ? 'Menu' : 'Profile'}
              picture={<YourPicture account={account} />}
              hand={hand ? menu : undefined}
            />
          </>
        ) : (
          settled && (
            <button type="button" className="sx-shell-sign-in" data-line="" data-testid="shell-sign-in" onClick={() => signInFrom(route.cleanPath, onNavigate)}>
              Sign In
            </button>
          )
        )}
      </div>
    </header>
  )
}
