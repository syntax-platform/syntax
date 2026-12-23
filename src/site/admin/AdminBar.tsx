// The frame of the portal: the way out, its places and whose account this is. The place that is open is one piece with
// the sheet under the bar; on a small screen the places stand under the sheet instead.
import { ChartColumn, BookOpen, History, Inbox, Users } from 'lucide-react'
import { useAccountState } from '../account/accountState'
import { ProfileMenu, type ProfileMenuModel } from '../frame/ProfileMenu'
import { InitialPicture } from '../profile/InitialPicture'
import { useShownPicture } from '../profile/profilePicture'
import { BackDrawing } from '../shell/BackArrow'
import { pressLink } from '../ui/page'
import { useAdmin } from './AdminHost'
import { ADMIN_TABS, type AdminPlace, type AdminTab } from './adminPath'
import { count } from './adminWords'

const ICONS = { overview: ChartColumn, inbox: Inbox, people: Users, courses: BookOpen, record: History } satisfies Record<AdminTab, unknown>

export function AdminBar({ place, profileMenu, onLeave }: { place: AdminPlace; profileMenu: ProfileMenuModel; onLeave: () => void }) {
  const { path, wide, go } = useAdmin()
  const { account } = useAccountState()
  const picture = useShownPicture(account)
  const tab = ADMIN_TABS.find(tab => tab.value === place.tab)!
  // One person or course on a small screen is a screen of its own: its way back is to the list.
  const inside = place.id !== null && !wide
  return (
    <header className="adm-bar">
      <button type="button" className="sx-back adm-leave" onClick={inside ? () => go(tab.path) : onLeave} data-testid="admin-leave">
        <BackDrawing />{inside ? tab.label : 'Leave'}
      </button>
      {!wide && !inside && <span className="adm-bar-name" aria-hidden="true">{tab.label}</span>}
      <ProfileMenu
        {...profileMenu}
        account={account}
        path={path}
        onNavigate={go}
        ariaLabel="Your Account"
        picture={picture.kind === 'photo' ? <img src={picture.url} alt="" className="sx-profile-avatar" /> : <InitialPicture name={account?.displayName ?? 'Syntax'} />}
      />
    </header>
  )
}

export function AdminPlaces({ place, waiting }: { place: AdminPlace; waiting: number }) {
  const { go, path } = useAdmin()
  return (
    <nav className="adm-places" aria-label="Admin">
      {ADMIN_TABS.map(({ value, label, path: to }) => {
        const Icon = ICONS[value]
        return (
          <a key={value} href={to} aria-current={value === place.tab ? 'page' : undefined} onClick={event => pressLink(event, () => { if (path !== to) go(to) })} data-testid={`admin-place-${value}`}>
            <span className="adm-place-face">
              <Icon size={21} strokeWidth={2} aria-hidden="true" />
              {label}
              {value === 'inbox' && waiting > 0 && <b>{count(waiting)}<span className="sx-sr-only"> waiting</span></b>}
            </span>
          </a>
        )
      })}
    </nav>
  )
}
