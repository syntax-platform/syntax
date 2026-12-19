import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'wouter'
import { CapsuleControl } from '../components/capsule/CapsuleControl'
import { PROFILE_TABS, profilePath, profileTabOf, type ProfileTab } from '../frame/routeState'
import { schoolIsOn } from '../core/schoolSwitch'
import './profileTabs.css'

const LABEL: Record<ProfileTab, string> = { overview: 'Overview', classes: 'School', statistics: 'Statistics', account: 'Account' }
/** The tabs on the switch. Account opens as a window over Overview; School shows only while it is on (N87). */
function switchTabs(): ProfileTab[] {
  return PROFILE_TABS.filter(t => t !== 'account' && (t !== 'classes' || schoolIsOn()))
}

/**
 * Profile's tabs (plan/design/profile.md section 3). Each tab is its own address, so a link opens it,
 * a reload keeps it and the browser's Back steps through them. Profile stays mounted while another
 * page shows, and keeps its tab until the address is a Profile one again. The tabs stay under the
 * site bar while the page scrolls.
 */
export function ProfileTabs({
  onNavigate,
  actions,
  children,
}: {
  onNavigate: (path: string) => void
  /** Keys at the bar's right: Accolades and Account (EXPERIENCE.md 7b). */
  actions?: ReactNode
  children: (tab: ProfileTab) => ReactNode
}) {
  const [location] = useLocation()
  const asked = profileTabOf(location)
  // The tab shown, and the one before it, so the new one slides in from its side.
  const [shown, setShown] = useState<{ tab: ProfileTab; from: ProfileTab }>(() => ({ tab: asked ?? 'overview', from: asked ?? 'overview' }))
  if (asked && asked !== shown.tab) setShown({ tab: asked, from: shown.tab })
  const tab = asked ?? shown.tab

  // Once the tabs are held under the bar, a line under them says so. A marker just above them tells
  // when, so nothing is measured while scrolling.
  const edge = useRef<HTMLSpanElement>(null)
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const marker = edge.current
    if (!marker || typeof IntersectionObserver === 'undefined') return
    const bar = parseFloat(getComputedStyle(marker).getPropertyValue('--pt-top')) || 0
    const watch = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting && entry.boundingClientRect.top < bar + 1),
      { rootMargin: `-${bar + 1}px 0px 0px 0px` },
    )
    watch.observe(marker)
    return () => watch.disconnect()
  }, [])

  const pick = (next: ProfileTab) => {
    if (next === tab) return
    onNavigate(profilePath(next))
    window.scrollTo(0, 0)
  }

  const order = (t: ProfileTab) => PROFILE_TABS.indexOf(t)
  return (
    <>
      <span ref={edge} className="sx-pt-edge" aria-hidden="true" />
      <div className="sx-pt-bar" data-stuck={stuck || undefined}>
        <CapsuleControl
          choices={switchTabs().map(value => ({ value, label: LABEL[value] }))}
          value={tab === 'account' ? 'overview' : tab}
          onChange={pick}
          ariaLabel="Profile"
          testId="profile-tabs"
        />
        {actions && <div className="sx-pt-actions-end">{actions}</div>}
      </div>
      <div
        key={tab === 'account' ? 'overview' : tab}
        className="sx-pt-panel"
        data-from={order(tab) >= order(shown.from) ? 'right' : 'left'}
        data-testid={`profile-tab-${tab === 'account' ? 'overview' : tab}`}
      >
        {children(tab)}
      </div>
    </>
  )
}
