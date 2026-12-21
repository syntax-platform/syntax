import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { CapsuleControl } from '../../components/capsule/CapsuleControl'
import type { ColorModePreference } from '../../core/theme/colorMode'
import type { SitePrefs } from '../settingsModel'
import { CommunitySection } from './CommunitySection'
import { openCreateAfterMove } from '../../create/createSheetState'
import { CoursesSection } from './CoursesSection'
import { GeneralSection } from './GeneralSection'
import './settingsPage.css'

export type SettingsSection = 'general' | 'courses' | 'community' | 'ai'

export interface SettingsPageProps {
  section: SettingsSection
  colorMode: ColorModePreference
  onChangeColorMode: (next: ColorModePreference) => boolean | void
  soundOn: boolean
  onChangeSound: (next: boolean) => boolean | void
  prefs: SitePrefs
  onPatchPrefs: (patch: Partial<SitePrefs>) => boolean | void
  onResetAllSettings: () => boolean | void
  onNotice?: (message: string) => void
  onNavigate: (path: string) => void
  /** What Add Lessons shows when it opens (the Add screen), and whether it is open. */
  addSheet: ReactNode
  addOpen: boolean
  onAddOpen: (open: boolean) => void
  /** The address shown, for Community's own pages inside Settings. */
  path?: string
}

const PATHS: Record<SettingsSection, string> = {
  general: '/settings',
  courses: '/settings/courses',
  community: '/settings/community',
  ai: '/create',
}

/** The tabs, in Profile's centred switch. AI is not here: it lives in Create. Community since N89. */
function tabsOf(): readonly { value: Exclude<SettingsSection, 'ai'>; label: string }[] {
  return [
    { value: 'general', label: 'General' },
    { value: 'courses', label: 'Courses' },
    { value: 'community', label: 'Community' },
  ]
}

/**
 * Settings: its name, which scrolls away, then its tabs, held under the site bar so they always say where you are
 * (owner, 2026-12-19), each tab its own address, and the tab's cards under it. The pixel picture over the name is put
 * away for now (owner, 2026-12-21): the head is only the name, so the cards start near the top.
 */
export function SettingsPage(props: SettingsPageProps) {
  const { section, onNavigate } = props
  // AI moved to Create; an old link to it opens Create on Your AI, over Home.
  useEffect(() => {
    if (section !== 'ai') return
    openCreateAfterMove('settings', 'ai', '/')
    onNavigate('/')
  }, [section, onNavigate])

  // Once the switch is held under the bar, a hairline under it says so. A marker just above it
  // tells when, so nothing is measured while scrolling.
  const edge = useRef<HTMLSpanElement>(null)
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const marker = edge.current
    if (!marker || typeof IntersectionObserver === 'undefined') return
    const bar = parseFloat(getComputedStyle(marker).getPropertyValue('--set-top')) || 0
    const watch = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting && entry.boundingClientRect.top < bar + 1),
      { rootMargin: `-${bar + 1}px 0px 0px 0px` },
    )
    watch.observe(marker)
    return () => watch.disconnect()
  }, [])

  const tab = section === 'ai' ? 'general' : section
  const from = useTabSide(tab)
  return (
    <section className="sx-settings" aria-label="Settings" data-testid="page-settings" data-section={tab}>
      <h1 className="sx-set-title">Settings</h1>
      <span ref={edge} className="sx-set-edge" aria-hidden="true" />
      {/* Only the tabs are held under the site bar, at one height; Community's own row of tabs will join them here. */}
      <div className="sx-set-bar" data-stuck={stuck || undefined}>
        <CapsuleControl
          choices={tabsOf()}
          value={tab}
          onChange={next => {
            if (next === tab) return
            onNavigate(PATHS[next])
            window.scrollTo(0, 0)
          }}
          ariaLabel="Settings"
          testId="settings-sections"
        />
      </div>
      <div key={tab} className="sx-set-panel" data-tab={tab} data-testid={`settings-tab-${tab}`} style={{ '--set-from': `${from * 24}px` } as CSSProperties}>
        {tab === 'general' ? (
          <GeneralSection {...props} />
        ) : tab === 'community' ? (
          <CommunitySection {...props} />
        ) : (
          <CoursesSection {...props} />
        )}
      </div>
    </section>
  )
}

/**
 * Which side a new tab's cards come in from: the side of the tab that was left, so the cards move the way the pill
 * did. -1 from the left, 1 from the right, 0 for the first tab shown.
 */
function useTabSide(tab: string): number {
  const order = tabsOf().map(choice => choice.value as string)
  const last = useRef(tab)
  const side = useRef(0)
  if (last.current !== tab) {
    side.current = Math.sign(order.indexOf(tab) - order.indexOf(last.current))
    last.current = tab
  }
  return side.current
}
