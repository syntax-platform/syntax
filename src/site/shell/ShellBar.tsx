import type { RefObject } from 'react'
import type { SiteAccount } from '../account'
import { SearchField, type SiteSearchContext } from '../components/SearchField'
import { ProfileMenu, type ProfileMenuModel } from '../frame/ProfileMenu'
import type { RouteState } from '../frame/routeState'
import { InitialPicture } from '../profile/InitialPicture'
import { useShownPicture } from '../profile/profilePicture'
import { Slot } from '../slots/Part'
import { BackArrow } from './BackArrow'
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

/** At one end the way back and the way Home, in the middle the places, at the other end search, the menu and you. */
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
      {!home && (
        <div className="sx-shell-start sx-notch is-start">
          <BackArrow onBack={onBack} />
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
          <span className="sx-shell-place">{placeName(route)}</span>
        </div>
      )}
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
