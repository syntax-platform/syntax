import { useEffect, useRef } from 'react'
import type { SiteAccount } from '../account'
import { useAccountState } from '../account/accountState'
import { ProfileMenu, type ProfileMenuModel } from '../frame/ProfileMenu'
import { SyntaxWord } from '../components/SyntaxWord'
import type { RouteState } from '../frame/routeState'
import { InitialPicture } from '../profile/InitialPicture'
import { useShownPicture } from '../profile/profilePicture'
import { Search } from '../search/Search'
import type { Doing } from '../search/useDoings'
import { Slot } from '../slots/Part'
import { quietFocus } from '../ui/quietFocus'
import { keepArrivalRoute } from '../welcome/returnPath'
import { BackArrow } from './BackArrow'
import { showAtEnd } from './barEnd'
import { openHome, useHomeOpen, usePageUnder, type NavigateOptions } from './place'
import { PLACES } from './placeList'
import { ShellMenu, type ShellMenuModel } from './ShellMenu'
import { TheS } from './TheS'

export interface ShellBarProps {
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
 * On an open Home the name of Syntax, which closes it (in a hand the arrow does); on a page the S, which leads to the very
 * beginning. The places of the row have the S alone: the marked name says where you are and leads everywhere, and Create's
 * steps have their own way back. Every page further in has the arrow and its own name as one button. They are two grounds
 * in one corner, so one can fade into the other on the way (sheet.css); a page's stays until its page has gone.
 */
function Start({ route, onNavigate, onBack }: Pick<ShellBarProps, 'route' | 'onNavigate' | 'onBack'>) {
  const open = useHomeOpen()
  const home = route.cleanPath === '/'
  const under = usePageUnder()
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
        <div className="sx-shell-start sx-notch" data-at={place ? 'place' : 'page'} inert={home || undefined}>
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
          {!place && <BackArrow name={placeName(page)} onBack={onBack} />}
        </div>
      )}
      <div className="sx-shell-start sx-notch" data-at={home ? (open ? 'open' : 'closed') : 'away'} inert={!(home && open) || undefined} aria-hidden={!home || undefined}>
        <button type="button" className="sx-shell-word" data-line="" aria-label="Syntax, Close Home" title="Close Home" data-testid="shell-word" onClick={close}>
          <SyntaxWord />
        </button>
        <BackArrow onBack={close} testId={home ? 'shell-back' : 'home-back'} />
      </div>
    </>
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
  onNavigate,
  onBack,
}: ShellBarProps) {
  const picture = useShownPicture(account)
  const { settled } = useAccountState()
  // Another page is another place: nothing stays open over it.
  useEffect(() => () => showAtEnd(null), [route.cleanPath])
  return (
    <header className="sx-shell-bar" data-testid="shell-bar">
      <Start route={route} onNavigate={onNavigate} onBack={onBack} />
      <div className="sx-shell-tools sx-notch">
        {account ? (
          <>
            <Search path={route.cleanPath} doings={doings} onNavigate={onNavigate} />
            <Slot id="frame.bar.end@1" model={{}} className="sx-bar-end-slot" />
            <ShellMenu menu={menu} onNavigate={onNavigate} />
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
            <button type="button" className="sx-shell-sign-in" data-line="" data-testid="shell-sign-in" onClick={() => signInFrom(route.cleanPath, onNavigate)}>
              Sign In
            </button>
          )
        )}
      </div>
    </header>
  )
}
