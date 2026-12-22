import { useLayoutEffect, useRef } from 'react'
import type { SiteAccount } from '../account'
import { useAccountState } from '../account/accountState'
import { ProfileMenu, type ProfileMenuModel } from '../frame/ProfileMenu'
import type { RouteState } from '../frame/routeState'
import { InitialPicture } from '../profile/InitialPicture'
import { useShownPicture } from '../profile/profilePicture'
import { Search } from '../search/Search'
import type { Doing } from '../search/useDoings'
import { Slot } from '../slots/Part'
import { quietFocus } from '../ui/quietFocus'
import { keepArrivalRoute } from '../welcome/returnPath'
import { BackArrow } from './BackArrow'
import { openHome, useHomeOpen, type NavigateOptions } from './place'
import { PLACES } from './placeList'
import { Places } from './Places'
import { ShellMenu, type ShellMenuModel } from './ShellMenu'
import { TheS } from './TheS'

export interface ShellBarProps {
  menuOpen: boolean
  onMenuOpen: (open: boolean) => void
  route: RouteState
  account: SiteAccount | null
  menu: ShellMenuModel
  profileMenu: ProfileMenuModel
  doings: readonly Doing[]
  onNavigate: (path: string, options?: NavigateOptions) => void
  onBack: () => void
}

/** What a page is called in the bar. */
function placeName(route: RouteState): string {
  if (route.settingsTab === 'courses') return 'Your Courses'
  return route.screenTitle
}

/**
 * The S, which leads to the very beginning, and the arrow, which leads to the page you were on before and says nothing
 * else. An open Home has the arrow alone, which closes it: the halves of the S are busy at the ends of its row. It is the
 * same arrow and the same ground on every page, so both only ever glide. A page's name is a title of its own, and is left
 * out where a marked place already says it.
 */
function Start({ route, onNavigate, onBack }: Pick<ShellBarProps, 'route' | 'onNavigate' | 'onBack'>) {
  const start = useRef<HTMLDivElement>(null)
  const home = route.cleanPath === '/'
  const open = useHomeOpen()
  const name = placeName(route)
  const said = PLACES.some(place => place.within.test(route.cleanPath))
  useLayoutEffect(() => {
    const el = start.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const measure = () => el.style.setProperty('--start-wide', `${el.offsetWidth}px`)
    const watch = new ResizeObserver(measure)
    measure()
    watch.observe(el)
    void el.offsetWidth
    delete el.dataset.still
    return () => watch.disconnect()
  }, [])
  return (
    <div ref={start} className="sx-shell-start" data-at={home ? (open ? 'open' : 'closed') : 'page'} data-still="">
      <i className="sx-start-ground" aria-hidden="true" />
      {home ? (
        <span className="sx-shell-mark" />
      ) : (
        <a
          href="/"
          className="sx-shell-mark"
          aria-label="Syntax"
          data-testid="shell-mark"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onNavigate('/', { open: false })
          }}
        >
          <TheS />
        </a>
      )}
      <BackArrow
        away={home && !open}
        onBack={
          home
            ? () => {
                openHome(false)
                quietFocus(document.querySelector<HTMLElement>('.sx-home-mark'))
              }
            : onBack
        }
      />
      {!home && <span key={name} className="sx-shell-place" data-said={said || undefined}>{name}</span>}
    </div>
  )
}

/** To the sign-in screen, and back to this page once signed in. */
function signInFrom(path: string, onNavigate: ShellBarProps['onNavigate']) {
  keepArrivalRoute(path)
  onNavigate('/')
}

/** At one end the S and the way back, in the middle the row of places, at the other end search, the menu and you. */
export function ShellBar({
  route,
  account,
  menu,
  profileMenu,
  doings,
  menuOpen,
  onMenuOpen,
  onNavigate,
  onBack,
}: ShellBarProps) {
  const picture = useShownPicture(account)
  const { settled } = useAccountState()
  const home = route.cleanPath === '/'
  return (
    <header className="sx-shell-bar" data-testid="shell-bar">
      <Start route={route} onNavigate={onNavigate} onBack={onBack} />
      {!home && <Places path={route.cleanPath} onNavigate={onNavigate} />}
      <div className="sx-shell-tools sx-notch">
        {account ? (
          <>
            <Search path={route.cleanPath} doings={doings} onNavigate={onNavigate} />
            <Slot id="frame.bar.end@1" model={{}} className="sx-bar-end-slot" />
            <ShellMenu menu={menu} open={menuOpen} onOpen={onMenuOpen} onNavigate={onNavigate} />
            <ProfileMenu
              {...profileMenu}
              account={account}
              path={route.cleanPath}
              onNavigate={onNavigate}
              ariaLabel="Profile"
              picture={
                picture.kind === 'photo' ? (
                  <img src={picture.url} alt="" className="sx-profile-avatar" />
                ) : (
                  <InitialPicture name={account?.displayName ?? 'Syntax'} />
                )
              }
            />
          </>
        ) : (
          settled && (
            <button type="button" className="sx-shell-sign-in" data-testid="shell-sign-in" onClick={() => signInFrom(route.cleanPath, onNavigate)}>
              Sign In
            </button>
          )
        )}
      </div>
    </header>
  )
}
