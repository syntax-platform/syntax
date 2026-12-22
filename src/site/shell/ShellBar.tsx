import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { SiteAccount } from '../account'
import { SearchField, type SiteSearchContext } from '../components/SearchField'
import { ProfileMenu, type ProfileMenuModel } from '../frame/ProfileMenu'
import type { RouteState } from '../frame/routeState'
import { InitialPicture } from '../profile/InitialPicture'
import { useShownPicture } from '../profile/profilePicture'
import { Slot } from '../slots/Part'
import { quietFocus } from '../ui/quietFocus'
import { BackArrow } from './BackArrow'
import { openHome, useHomeOpen } from './place'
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
  searchRef: RefObject<HTMLInputElement | null>
  searchValue: string
  onSearchChange: (next: string) => void
  searchContext?: SiteSearchContext
  onNavigate: (path: string) => void
  onBack: () => void
}

/** What a page is called beside the S.  */
function placeName(route: RouteState): string {
  if (route.settingsTab === 'courses') return 'Your Courses'
  if (route.settingsTab === 'community') return 'Community'
  return route.screenTitle
}

/**
 * The S, the way back and the name of the page. An open Home has the arrow alone, which closes it: the halves of the S are
 * busy at the ends of its notch. It is the same arrow and the same ground on every page, so both only ever glide.
 */
function Start({ route, onNavigate, onBack }: Pick<ShellBarProps, 'route' | 'onNavigate' | 'onBack'>) {
  const start = useRef<HTMLDivElement>(null)
  const home = route.cleanPath === '/'
  const open = useHomeOpen()
  const name = placeName(route)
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
          aria-label="Back to Home"
          data-testid="shell-mark"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onNavigate('/')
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
      {!home && <span key={name} className="sx-shell-place">{name}</span>}
    </div>
  )
}

/** At one end the way Home and the way back, in the middle the places, at the other end search, the menu and you. */
export function ShellBar({
  route,
  account,
  menu,
  profileMenu,
  searchRef,
  searchValue,
  onSearchChange,
  searchContext,
  menuOpen,
  onMenuOpen,
  onNavigate,
  onBack,
}: ShellBarProps) {
  const picture = useShownPicture(account)
  const home = route.cleanPath === '/'
  const library = route.cleanPath === '/library'
  return (
    <header className="sx-shell-bar" data-testid="shell-bar">
      <Start route={route} onNavigate={onNavigate} onBack={onBack} />
      {!home && <Places path={route.cleanPath} onNavigate={onNavigate} />}
      <div className="sx-shell-tools sx-notch">
        {!library && (
          <SearchField
            inputRef={searchRef}
            value={searchValue}
            onChange={onSearchChange}
            mode={route.cleanPath === '/add' ? 'add' : 'global'}
            showShortcutHint
            inDeskBar
            away={route.settingsTab === 'community'}
            onNavigate={onNavigate}
            searchContext={searchContext}
          />
        )}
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
      </div>
    </header>
  )
}
