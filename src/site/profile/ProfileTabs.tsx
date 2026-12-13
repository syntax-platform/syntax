// TRIAL, never merged: the tabs of Profile. The tab is in the address (#/profile?tab=classes), so a link
// opens it, a reload keeps it, and the browser's Back steps through them.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CapsuleControl } from '../components/capsule/CapsuleControl'
import './profileTabs.css'

export type ProfileTab = 'overview' | 'classes' | 'statistics' | 'account'
const LABEL: Record<ProfileTab, string> = { overview: 'Overview', classes: 'Classes', statistics: 'Statistics', account: 'Account' }

const read = (tabs: readonly ProfileTab[]): ProfileTab => {
  // The site's router moves ?tab= in front of the # when a link is opened, so both places are read.
  const asked = new URLSearchParams(window.location.hash.split('?')[1] ?? window.location.search).get('tab') as ProfileTab
  return tabs.includes(asked) ? asked : 'overview'
}

export function ProfileTabs({ tabs, children }: { tabs: readonly ProfileTab[]; children: (tab: ProfileTab) => ReactNode }) {
  const [tab, setTab] = useState(() => read(tabs))
  const from = useRef(0)
  const at = tabs.indexOf(tab)

  useEffect(() => {
    const follow = () => {
      if (window.location.hash.startsWith('#/profile')) setTab(read(tabs))
    }
    window.addEventListener('popstate', follow)
    window.addEventListener('hashchange', follow)
    return () => {
      window.removeEventListener('popstate', follow)
      window.removeEventListener('hashchange', follow)
    }
  }, [tabs])

  const pick = (next: ProfileTab) => {
    from.current = at
    setTab(next)
    const rest = new URLSearchParams(window.location.search)
    rest.delete('tab')
    const search = rest.size ? `?${rest}` : ''
    window.history.pushState(window.history.state, '', `${window.location.pathname}${search}#/profile${next === 'overview' ? '' : `?tab=${next}`}`)
    window.scrollTo(0, 0)
  }

  return (
    <>
      <div className="sx-pt-bar">
        <CapsuleControl
          choices={tabs.map(value => ({ value, label: LABEL[value] }))}
          value={tab}
          onChange={pick}
          ariaLabel="Profile"
          testId="profile-tabs"
        />
      </div>
      <div key={tab} className="sx-pt-panel" data-from={at >= from.current ? 'right' : 'left'} data-testid={`profile-tab-${tab}`}>
        {children(tab)}
      </div>
    </>
  )
}
