import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Settings as SettingsIcon } from 'lucide-react'
import { CapsuleControl } from '../../components/capsule/CapsuleControl'
import { PageTitle } from '../../ui/page'
import type { ColorModePreference } from '../../core/theme/colorMode'
import type { SitePrefs } from '../settingsModel'
import { CommunitySection } from './CommunitySection'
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

/** TRIAL: a stand-in for Community's own row of tabs, to prove the two rows sit well together. It leads nowhere. */
function TrialSubTabs() {
  const [at, setAt] = useState('browse')
  return (
    <div className="sx-set-sub">
      <CapsuleControl
        choices={[
          { value: 'browse', label: 'Browse' },
          { value: 'courses', label: 'All Courses' },
          { value: 'makers', label: 'Makers' },
        ]}
        value={at}
        onChange={setAt}
        ariaLabel="Community"
        testId="trial-community-tabs"
      />
    </div>
  )
}

/**
 * Settings: its name and the switch held together under the site bar, so it always says where you are
 * (owner, 2026-12-19), each tab its own address, and the tab's cards under it.
 */
export function SettingsPage(props: SettingsPageProps) {
  const { section, onNavigate } = props
  // AI moved to Create; an old link to it lands there.
  useEffect(() => {
    if (section === 'ai') onNavigate('/create')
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
  return (
    <section className="sx-settings" aria-label="Settings" data-testid="page-settings" data-section={tab}>
      <span ref={edge} className="sx-set-edge" aria-hidden="true" />
      <div className="sx-set-bar" data-stuck={stuck || undefined}>
        <PageTitle
          title="Settings"
          icon={SettingsIcon}
          scene="settings"
          actions={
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
          }
        />
        {tab === 'community' ? <TrialSubTabs /> : null}
      </div>
      <div key={tab} className="sx-set-panel" data-tab={tab} data-testid={`settings-tab-${tab}`}>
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
