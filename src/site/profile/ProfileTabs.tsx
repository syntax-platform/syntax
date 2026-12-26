import { useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'wouter'
import { CapsuleControl } from '../ui/tabs'
import { useHeld } from '../ui/useHeld'
import { PROFILE_TABS, profilePath, profileTabOf, type ProfileTab } from '../frame/routeState'
import './profileTabs.css'

const LABEL: Record<ProfileTab, string> = { overview: 'Overview', statistics: 'Statistics', admin: 'Admin', account: 'Account' }
/** The tabs on the switch. Account opens as a window over Overview, and Admin is only for who runs Syntax. */
const switchTabs = (admin: boolean) => PROFILE_TABS.filter(tab => tab !== 'account' && (admin || tab !== 'admin'))

/**
 * Profile's tab (plan/design/profile.md section 3), and the one before it so the new one slides in from its side.
 * Each tab is its own address, so a link opens it, a reload keeps it and the browser's Back steps through them.
 * Profile stays mounted while another page shows, and keeps its tab until the address is a Profile one again.
 */
export function useProfileTab(onNavigate: (path: string) => void, admin: boolean) {
  const [location] = useLocation()
  const named = profileTabOf(location)
  const asked = named === 'admin' && !admin ? 'overview' : named
  const [shown, setShown] = useState<{ tab: ProfileTab; from: ProfileTab }>(() => ({ tab: asked ?? 'overview', from: asked ?? 'overview' }))
  if (asked && asked !== shown.tab) setShown({ tab: asked, from: shown.tab })
  const tab = asked ?? shown.tab
  return {
    tab,
    from: shown.from,
    pick: (next: ProfileTab) => {
      if (next !== tab) onNavigate(profilePath(next))
    },
  }
}

/**
 * One row under Profile's head: the switch between its tabs on the left, the learner's own keys
 * (Edit Profile, Account) on the right. It stays under the site bar while the page scrolls; once held there, a line
 * under it says so. A marker just above it tells when, so nothing is measured while scrolling.
 */
export function ProfileBar({ tab, admin, onPick, keys }: { tab: ProfileTab; admin: boolean; onPick: (next: ProfileTab) => void; keys: ReactNode }) {
  const edge = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  useHeld(edge, bar, 1)

  return (
    <>
      <span ref={edge} className="sx-pt-edge" aria-hidden="true" />
      <div ref={bar} className="sx-pt-bar">
        <CapsuleControl
          className="sx-pt-switch"
          choices={switchTabs(admin).map(value => ({ value, label: LABEL[value] }))}
          value={tab === 'account' ? 'overview' : tab}
          onChange={next => {
            onPick(next)
            // With the row held under the bar, the new tab starts at its own top. Otherwise nothing moves.
            if (bar.current?.hasAttribute('data-stuck')) edge.current?.scrollIntoView()
          }}
          ariaLabel="Profile"
          testId="profile-tabs"
        />
        <div className="sx-pt-keys">{keys}</div>
      </div>
    </>
  )
}

/**
 * The tab's page. A new one slides in 18 px from the side of the tab it replaces. The first one has no slide of its
 * own: it arrives with the page, and a slide kept for it would play a second time when the arrival ends.
 */
export function ProfilePanel({ tab, from, children }: { tab: ProfileTab; from: ProfileTab; children: ReactNode }) {
  const order = (t: ProfileTab) => PROFILE_TABS.indexOf(t)
  const shown = tab === 'account' ? 'overview' : tab
  const switched = shown !== (from === 'account' ? 'overview' : from)
  return (
    <div
      key={shown}
      className="sx-pt-panel"
      data-from={switched ? (order(tab) >= order(from) ? 'right' : 'left') : undefined}
      data-testid={`profile-tab-${shown}`}
    >
      {children}
    </div>
  )
}
