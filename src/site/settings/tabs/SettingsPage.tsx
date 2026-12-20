import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Settings as SettingsIcon } from 'lucide-react'
import { CapsuleControl } from '../../components/capsule/CapsuleControl'
import { PageTitle } from '../../ui/page'
import type { ColorModePreference } from '../../core/theme/colorMode'
import type { SitePrefs } from '../settingsModel'
import { schoolIsOn } from '../../core/schoolSwitch'
import { ClassesSection } from './ClassesSection'
import { CommunitySection } from './CommunitySection'
import { CoursesSection } from './CoursesSection'
import { GeneralSection } from './GeneralSection'
import './settingsPage.css'

export type SettingsSection = 'general' | 'classes' | 'courses' | 'community' | 'ai'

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
  /** Show the demo's sample lessons, as the Library does. */
  samples?: boolean
  /** The address shown, for Community's own pages inside Settings. */
  path?: string
}

const PATHS: Record<SettingsSection, string> = {
  general: '/settings',
  classes: '/settings/classes',
  courses: '/settings/courses',
  community: '/settings/community',
  ai: '/create',
}

/** The tabs, in Profile's centred switch. AI is not here: it lives in Create. Classes only while School is on (N87). Community since N89. */
function tabsOf(): readonly { value: Exclude<SettingsSection, 'ai'>; label: string }[] {
  return [
    { value: 'general', label: 'General' },
    ...(schoolIsOn() ? [{ value: 'classes' as const, label: 'Classes' }] : []),
    { value: 'courses', label: 'Courses' },
    { value: 'community', label: 'Community' },
  ]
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

  const tab = section === 'ai' || (section === 'classes' && !schoolIsOn()) ? 'general' : section
  return (
    <section className="sx-settings" aria-label="Settings" data-testid="page-settings" data-section={tab}>
      <span ref={edge} className="sx-set-edge" aria-hidden="true" />
      <div className="sx-set-bar" data-stuck={stuck || undefined}>
        <PageTitle
          title="Settings"
          icon={SettingsIcon}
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
      </div>
      <div key={tab} className="sx-set-panel" data-tab={tab} data-testid={`settings-tab-${tab}`}>
        {tab === 'general' ? (
          <GeneralSection {...props} />
        ) : tab === 'classes' ? (
          <ClassesSection onNavigate={onNavigate} onNotice={props.onNotice} showSema={props.prefs.showSema} />
        ) : tab === 'community' ? (
          <CommunitySection {...props} />
        ) : (
          <CoursesSection {...props} />
        )}
      </div>
    </section>
  )
}
