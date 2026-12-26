import { memo, useDeferredValue, useEffect, useMemo, useRef, type ReactNode } from 'react'
import type { SiteAccount } from '../account'
import { useAccountState } from '../account/accountState'
import { ProfileButton, ProfileParts, type ProfileMenuModel } from '../frame/ProfileMenu'
import { SyntaxWord } from '../components/SyntaxWord'
import type { RouteState } from '../frame/routeState'
import { YourPicture } from '../profile/YourPicture'
import { Search } from '../search/Search'
import type { Doing } from '../search/useDoings'
import { Sheet } from '../ui/sheet'
import { quietFocus } from '../ui/quietFocus'
import { useMedia } from '../ui/useMedia'
import { keepArrivalRoute } from '../welcome/returnPath'
import { BackArrow } from './BackArrow'
import { showAtEnd, useAtEnd } from './barEnd'
import { HAND } from './hand'
import { openHome, useHomeOpen, usePageUnder, type NavigateOptions } from './place'
import { PLACES } from './placeList'
import { useHomeAsLeft } from './row/homeAsLeft'
import { MenuButton, MenuParts, type ShellMenuModel } from './ShellMenu'
import { TheS } from './TheS'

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

/**
 * On an open Home the name of Syntax, which closes it; on a page the S, which leads to the very beginning. The places of the row have the S alone: the marked name says where you are and leads everywhere, and Create's
 * steps have their own way back. Every page further in has its own name beside the S, which only says where you are. They are two grounds
 * in one corner, so one can fade into the other on the way (sheet.css); a page's stays until its page has gone.
 */
function Start({ route, onNavigate }: Pick<ShellBarProps, 'route' | 'onNavigate'>) {
  const open = useHomeOpen()
  const home = route.cleanPath === '/'
  const under = usePageUnder()
  const left = useHomeAsLeft(home, open)
  const last = useRef(route)
  if (!home) last.current = route
  const page = last.current
  const place = PLACES.some(place => place.path === page.cleanPath) || page.cleanPath.startsWith('/create/connect')
  const close = () => {
    openHome(false)
    quietFocus(document.querySelector<HTMLElement>('.sx-home-mark'))
  }
  return (
    <>
      {(!home || under) && (
        <div className="sx-shell-start sx-notch" data-at={place ? 'place' : 'page'} data-home={left} inert={home || undefined}>
          <a
            href="/"
            className="sx-shell-mark"
            data-line=""
            aria-label="Syntax"
            title="Start"
            data-testid="shell-mark"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onNavigate('/', { open: false })
            }}
          >
            <TheS />
          </a>
          {!place && <span className="sx-shell-name">{placeName(page)}</span>}
        </div>
      )}
      <div className="sx-shell-start sx-notch" data-at={home ? (open ? 'open' : 'closed') : 'away'} inert={!(home && open) || undefined} aria-hidden={!home || undefined}>
        <button type="button" className="sx-shell-word" data-line="" aria-label="Syntax, Close Home" title="Close Home" data-testid="shell-word" onClick={close}>
          <SyntaxWord />
        </button>
      </div>
    </>
  )
}

/** The first pages, each from a tab or your picture's menu. Every other page was gone into from one of them, and has the way back. */
const TOPS: Record<string, string> = { '/library': 'Library', '/community': 'Community', '/create': 'Create', '/profile': 'Profile' }
const TOP_STEPS = /^\/(community\/(courses|bundles|makers)|create\/(courses|ai|connect)|profile\/[a-z]+)$/

/** In a hand: the name of the page, large, and before it the way back where there is one. The S is in the tabs (row/Tabs.tsx), and every place without a tab in your picture's menu. */
function HandStart({ route, onBack }: Pick<ShellBarProps, 'route' | 'onBack'>) {
  const path = route.cleanPath
  if (path === '/') return null
  const top = TOPS[path] ?? (TOP_STEPS.test(path) ? TOPS[`/${path.split('/')[1]}`] : undefined)
  return (
    <div className="sx-hand-start" data-top={top ? '' : undefined}>
      {!top && <BackArrow onBack={onBack} />}
      {/* What's New says its own name, as large as the sky. */}
      {path !== '/whats-new' && <span className="sx-hand-name" aria-hidden="true">{top ?? placeName(route)}</span>}
    </div>
  )
}

/** To the sign-in screen, and back to this page once signed in. */
function signInFrom(path: string, onNavigate: ShellBarProps['onNavigate']) {
  keepArrivalRoute(path)
  onNavigate('/')
}

/**
 * The one panel both buttons open: Menu or Profile, each the same panel with its own parts. In a hand it is a sheet. Both
 * are in it from the start. The parts come in with the panel; when one menu makes way for the other they are there already.
 */
const BarPanel = memo(function BarPanel({ account, hand, menu, profileMenu, path, onNavigate }: Pick<ShellBarProps, 'menu' | 'profileMenu' | 'onNavigate'> & { account: SiteAccount; hand: boolean; path: string }) {
  const inMenu = useAtEnd('menu')
  const inProfile = useAtEnd('profile')
  const open = inMenu ? 'menu' : inProfile ? 'profile' : null
  const last = useRef<{ open: typeof open; swapped: boolean }>({ open, swapped: false })
  if (last.current.open !== open) last.current = { open, swapped: Boolean(open && last.current.open) }
  const parts = (of: 'menu' | 'profile', children: ReactNode) => (
    <div className="sx-sm" data-off={(open ?? 'profile') !== of || undefined} data-swapped={last.current.swapped || undefined}>{children}</div>
  )
  return (
    <Sheet kept open={inMenu || inProfile} onClose={() => showAtEnd(null)} title={inMenu ? 'Menu' : 'Profile'} width="side" testId="bar-panel">
      {!hand && parts('menu', <MenuParts menu={menu} onNavigate={onNavigate} />)}
      {parts('profile', <ProfileParts {...profileMenu} account={account} path={path} asks={inProfile} picture={<YourPicture account={account} />} hand={hand ? menu : undefined} onNavigate={onNavigate} />)}
    </Sheet>
  )
})

/** While Search is open it stands over the rest of the bar (search.css). */
function Tools({ finds, children }: { finds: boolean; children: ReactNode }) {
  const finding = useAtEnd('search')
  return <div className="sx-shell-tools sx-notch" data-search={finds ? (finding ? 'open' : 'shut') : undefined}>{children}</div>
}

/** Search, the menu and you. What is shut hears of another page once that page is there, and only it is drawn again for that. */
function Ends({ path, account, hand, menu, profileMenu, doings, onNavigate }: Pick<ShellBarProps, 'menu' | 'profileMenu' | 'doings' | 'onNavigate'> & { account: SiteAccount; hand: boolean; path: string }) {
  const settled = useDeferredValue(path)
  const picture = useMemo(() => <YourPicture account={account} />, [account])
  return (
    <>
      <Search path={settled} doings={doings} onNavigate={onNavigate} />
      {!hand && <MenuButton />}
      <ProfileButton account={account} ariaLabel={hand ? 'Menu' : 'Profile'} picture={picture} />
      <BarPanel account={account} hand={hand} menu={menu} profileMenu={profileMenu} path={settled} onNavigate={onNavigate} />
    </>
  )
}

/** At one end the S and the way back, in the middle the row of places, at the other end search, the menu and you. */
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
      <Tools finds={Boolean(account)}>
        {account ? (
          <Ends path={route.cleanPath} account={account} hand={hand} menu={menu} profileMenu={profileMenu} doings={doings} onNavigate={onNavigate} />
        ) : (
          settled && (
            <button type="button" className="sx-shell-sign-in" data-line="" data-testid="shell-sign-in" onClick={() => signInFrom(route.cleanPath, onNavigate)}>
              Sign In
            </button>
          )
        )}
      </Tools>
    </header>
  )
}
