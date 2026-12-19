import { useState, type ReactNode } from 'react'
import { useLocation } from 'wouter'
import { CapsuleControl } from '../ui/tabs'
import { PROFILE_TABS, profilePath, profileTabOf, type ProfileTab } from '../frame/routeState'
import { schoolIsOn } from '../core/schoolSwitch'
import './profileTabs.css'

const LABEL: Record<ProfileTab, string> = { overview: 'Overview', classes: 'School', statistics: 'Statistics', account: 'Account' }
/** The tabs on the switch. Account opens as a window over Overview; School shows only while it is on (N87). */
function switchTabs(): ProfileTab[] {
  return PROFILE_TABS.filter(t => t !== 'account' && (t !== 'classes' || schoolIsOn()))
}

/**
 * Profile's tab (plan/design/profile.md section 3), and the one before it so the new one slides in from its side.
 * Each tab is its own address, so a link opens it, a reload keeps it and the browser's Back steps through them.
 * Profile stays mounted while another page shows, and keeps its tab until the address is a Profile one again.
 */
export function useProfileTab(onNavigate: (path: string) => void) {
  const [location] = useLocation()
  const asked = profileTabOf(location)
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

/** The switch between Overview and Statistics. It sits in Profile's head, under Edit Profile and Account. */
export function ProfileSwitch({ tab, onPick }: { tab: ProfileTab; onPick: (next: ProfileTab) => void }) {
  return (
    <CapsuleControl
      className="sx-pt-switch"
      size="small"
      choices={switchTabs().map(value => ({ value, label: LABEL[value] }))}
      value={tab === 'account' ? 'overview' : tab}
      onChange={onPick}
      ariaLabel="Profile"
      testId="profile-tabs"
    />
  )
}

/** The tab's page. A new one slides in 18 px from the side of the tab it replaces. */
export function ProfilePanel({ tab, from, children }: { tab: ProfileTab; from: ProfileTab; children: ReactNode }) {
  const order = (t: ProfileTab) => PROFILE_TABS.indexOf(t)
  const shown = tab === 'account' ? 'overview' : tab
  return (
    <div key={shown} className="sx-pt-panel" data-from={order(tab) >= order(from) ? 'right' : 'left'} data-testid={`profile-tab-${shown}`}>
      {children}
    </div>
  )
}
