import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Settings as SettingsIcon } from 'lucide-react'
import { CapsuleControl } from '../../components/capsule/CapsuleControl'
import { getChannel, type SyntaxChannel } from '../../core/channel'
import { useLab } from '../../core/labs'
import type { ColorModePreference } from '../../core/theme/colorMode'
import { openCreateAfterMove } from '../../create/createSheetState'
import { PageTitle } from '../../ui/page'
import type { SitePrefs } from '../settingsModel'
import { AboutSection } from './AboutSection'
import { CommunitySection } from './CommunitySection'
import { CoursesSection } from './CoursesSection'
import { GeneralSection } from './GeneralSection'
import { LabsSection } from './LabsSection'
import './settingsPage.css'

export type SettingsSection = 'general' | 'labs' | 'about' | 'courses' | 'community' | 'ai'
type TopTab = 'settings' | 'courses' | 'community'
type SettingsSubTab = 'general' | 'labs' | 'about'

export interface SettingsPageProps {
  section: SettingsSection
  channel?: SyntaxChannel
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

const TOP_PATHS: Record<TopTab, string> = {
  settings: '/settings',
  courses: '/settings/courses',
  community: '/settings/community',
}

const SUB_PATHS: Record<SettingsSubTab, string> = {
  general: '/settings',
  labs: '/settings/labs',
  about: '/settings/about',
}

const TOP_TABS: readonly { value: TopTab; label: string }[] = [
  { value: 'settings', label: 'Settings' },
  { value: 'courses', label: 'Courses' },
  { value: 'community', label: 'Community' },
]

const SETTINGS_SUB_TABS: readonly { value: SettingsSubTab; label: string }[] = [
  { value: 'general', label: 'General' },
  { value: 'labs', label: 'Labs' },
  { value: 'about', label: 'About' },
]

function topTabOf(section: SettingsSection): TopTab {
  if (section === 'courses') return 'courses'
  if (section === 'community') return 'community'
  return 'settings'
}

function subTabOf(section: SettingsSection): SettingsSubTab {
  if (section === 'labs') return 'labs'
  if (section === 'about') return 'about'
  return 'general'
}

/**
 * Settings: compact heading, top-level tabs (Settings, Courses, Community), and inside Settings a clean sub-tab bar
 * (General, Labs, About) over a straight single-column page layout.
 */
export function SettingsPage(props: SettingsPageProps) {
  const { section, onNavigate } = props
  const untabbed = useLab('newLibrary')
  // AI moved to Create; an old link to it opens Create on Your AI, over Home.
  useEffect(() => {
    if (section !== 'ai') return
    openCreateAfterMove('settings', 'ai', '/')
    onNavigate('/')
  }, [section, onNavigate])
  return untabbed ? <OneSettingsPage {...props} /> : <TabbedSettingsPage {...props} />
}

function TabbedSettingsPage(props: SettingsPageProps) {
  const { section, channel, onNavigate, onNotice } = props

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

  const topTab = topTabOf(section)
  const subTab = subTabOf(section)
  const activePanel = topTab === 'settings' ? subTab : topTab
  const activeChannel = channel ?? getChannel()
  const artAway = topTab === 'community'
  const root = useRef<HTMLElement>(null)
  useArtAway(root, artAway)

  return (
    <section
      ref={root}
      className="sx-settings"
      aria-label="Settings"
      data-testid="page-settings"
      data-section={activePanel}
      data-top-tab={topTab}
      data-art-away={artAway || undefined}
    >
      <PageTitle title="Settings" icon={SettingsIcon} hue="blue" scene="settings" centred className="sx-set-head" />
      <span ref={edge} className="sx-set-edge" aria-hidden="true" />
      <div className="sx-set-bar" data-stuck={stuck || undefined}>
        <CapsuleControl
          choices={TOP_TABS}
          value={topTab}
          onChange={next => {
            if (next === topTab) return
            onNavigate(TOP_PATHS[next])
            window.scrollTo(0, 0)
          }}
          ariaLabel="Settings"
          testId="settings-sections"
        />
        {topTab === 'settings' && (
          <div className="sx-set-subnav">
            <CapsuleControl
              choices={SETTINGS_SUB_TABS}
              value={subTab}
              onChange={next => {
                if (next === subTab) return
                onNavigate(SUB_PATHS[next])
                window.scrollTo(0, 0)
              }}
              ariaLabel="Settings pages"
              size="small"
              testId="settings-subnav"
            />
          </div>
        )}
      </div>
      <div key={activePanel} className="sx-set-panel" data-tab={activePanel} data-testid={`settings-tab-${activePanel}`}>
        {topTab === 'settings' ? (
          subTab === 'labs' ? (
            <LabsSection onNotice={onNotice} />
          ) : subTab === 'about' ? (
            <AboutSection channel={activeChannel} onNavigate={onNavigate} onNotice={onNotice} />
          ) : (
            <GeneralSection {...props} />
          )
        ) : topTab === 'community' ? (
          <CommunitySection {...props} />
        ) : (
          <CoursesSection {...props} />
        )}
      </div>
    </section>
  )
}

/**
 * In the full-screen Syntax nothing is a tab: Settings is one page from Look and Sound to About, and Your Courses and
 * Community are places of their own, entered from Home or the menu. The bar says which one this is.
 */
function OneSettingsPage(props: SettingsPageProps) {
  const { section, channel, onNavigate, onNotice } = props
  const labs = useRef<HTMLDivElement>(null)
  const about = useRef<HTMLDivElement>(null)
  const place = section === 'courses' || section === 'community' ? section : 'settings'
  // An address that names one part opens the page at that part.
  useEffect(() => {
    const part = section === 'labs' ? labs.current : section === 'about' ? about.current : null
    part?.scrollIntoView?.({ block: 'start' })
  }, [section])
  const name = place === 'courses' ? 'Your Courses' : place === 'community' ? 'Community' : 'Settings'
  return (
    <section className="sx-settings is-one-page" aria-label={name} data-testid="page-settings" data-section={place}>
      <h1 className="sx-sr-only">{name}</h1>
      <div className="sx-set-panel" data-tab={place === 'settings' ? 'general' : place} data-testid={`settings-tab-${place === 'settings' ? 'general' : place}`}>
        {place === 'courses' ? (
          <CoursesSection {...props} />
        ) : place === 'community' ? (
          <CommunitySection {...props} />
        ) : (
          <>
            <GeneralSection {...props} />
            <div ref={labs} className="sx-set-part" id="labs">
              <LabsSection onNotice={onNotice} />
            </div>
            <div ref={about} className="sx-set-part" id="about">
              <AboutSection channel={channel ?? getChannel()} onNavigate={onNavigate} onNotice={onNotice} />
            </div>
          </>
        )}
      </div>
    </section>
  )
}

/**
 * Community needs the room, so on its tab the picture (when Pixel Page Banners lab is on) fades away and what is
 * under it slides up into its place; on the other tabs it comes back the same way. Only a tab change is measured,
 * never a scroll, and everything moves by transform and opacity (N41).
 */
let lastArt: { away: boolean; top: number; at: number } | null = null

function useArtAway(root: RefObject<HTMLElement | null>, away: boolean) {
  useLayoutEffect(() => {
    const page = root.current
    const bar = page?.querySelector<HTMLElement>('.sx-set-bar')
    if (!page || !bar) return
    const top = bar.getBoundingClientRect().top + window.scrollY
    const before = lastArt
    lastArt = { away, top, at: performance.now() }
    const leave = () => {
      if (lastArt) lastArt = { ...lastArt, at: performance.now() }
    }
    if (!before || before.away === away || performance.now() - before.at > 1000) return leave
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || typeof bar.animate !== 'function') return leave
    const ease = 'cubic-bezier(0.22, 1, 0.36, 1)'
    const shift = before.top - top
    if (Math.abs(shift) >= 1) {
      for (const part of page.querySelectorAll<HTMLElement>('.sx-set-head .sx-page-head-words, .sx-set-bar, .sx-set-panel')) {
        part.animate([{ transform: `translateY(${shift}px)` }, { transform: 'translateY(0)' }], { duration: 420, easing: ease, composite: 'add' })
      }
    }
    const art = page.querySelector<HTMLElement>('.sx-set-head .sx-ph-art')
    const shown = { opacity: 1, transform: 'none', visibility: 'visible' }
    const gone = { opacity: 0, transform: 'translateY(-16px) scale(0.98)', visibility: 'visible' }
    art?.animate(away ? [shown, gone] : [gone, shown], { duration: away ? 300 : 420, easing: ease })
    return leave
  }, [root, away])
}
