import type { RefObject } from 'react'
import { ChevronLeft } from 'lucide-react'
import type { SiteAccount } from '../account'
import { SearchField, type SiteSearchContext } from '../components/SearchField'
import { SyntaxLogo } from '../components/SyntaxLogo'
import { ProfileMenu, type ProfileMenuModel } from '../frame/ProfileMenu'
import type { RouteState } from '../frame/routeState'
import { SiteMenu, type SiteMenuModel } from '../frame/SiteMenu'
import { InitialPicture } from '../profile/InitialPicture'
import { useShownPicture } from '../profile/profilePicture'
import { Slot } from '../slots/Part'
import { QuickSettings } from './QuickSettings'

export interface ShellBarProps {
  /** Whether quick settings are out. */
  quick: boolean
  onQuick: (open: boolean) => void
  route: RouteState
  account: SiteAccount | null
  menu: SiteMenuModel
  profileMenu: ProfileMenuModel
  searchRef: RefObject<HTMLInputElement | null>
  searchValue: string
  onSearchChange: (next: string) => void
  searchSignal?: number
  searchContext?: SiteSearchContext
  onNavigate: (path: string) => void
}

/** What a page is called beside the S. The Library and Home need no name: their own screen says it. */
function placeName(route: RouteState): string {
  if (route.settingsTab === 'courses') return 'Your Courses'
  if (route.settingsTab === 'community') return 'Community'
  return route.screenTitle
}

/** At one end the way back Home and quick settings, at the other search, the menu and you. No tabs. */
export function ShellBar({
  route,
  account,
  menu,
  profileMenu,
  searchRef,
  searchValue,
  onSearchChange,
  searchSignal,
  searchContext,
  quick,
  onQuick,
  onNavigate,
}: ShellBarProps) {
  const picture = useShownPicture(account)
  const home = route.cleanPath === '/'
  const stage = route.cleanPath === '/library'
  return (
    <header className="sx-shell-bar" data-testid="shell-bar">
      <div className="sx-shell-start">
      {!home && (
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
          <ChevronLeft className="sx-shell-back" strokeWidth={2.6} aria-hidden="true" />
          <SyntaxLogo />
        </a>
      )}
      <QuickSettings menu={menu} open={quick} onOpen={onQuick} onNavigate={onNavigate} />
      {!home && !stage && <span className="sx-shell-place">{placeName(route)}</span>}
      </div>
      <div className="sx-shell-tools">
        {!stage && (
          <SearchField
            inputRef={searchRef}
            value={searchValue}
            onChange={onSearchChange}
            mode={route.cleanPath === '/add' ? 'add' : 'global'}
            showShortcutHint
            inDeskBar
            away={route.settingsTab === 'community'}
            onNavigate={onNavigate}
            globalOpenSignal={searchSignal}
            searchContext={searchContext}
          />
        )}
        <Slot id="frame.bar.end@1" model={{}} className="sx-bar-end-slot" />
        <SiteMenu {...menu} short onNavigate={onNavigate} path={route.cleanPath} />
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
