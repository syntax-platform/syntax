import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Settings as SettingsIcon } from 'lucide-react'
import { CapsuleControl } from '../../components/capsule/CapsuleControl'
import { PageTitle } from '../../ui/page'
import type { SyntaxChannel } from '../../core/channel'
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
 * Settings: its picture and name, which scroll away, then its tabs, held under the site bar so they always say where
 * you are (owner, 2026-12-19), each tab its own address, and the tab's cards under it.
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
  const artAway = tab === 'community'
  const root = useRef<HTMLElement>(null)
  useArtAway(root, artAway)
  return (
    <section ref={root} className="sx-settings" aria-label="Settings" data-testid="page-settings" data-section={tab} data-art-away={artAway || undefined}>
      <PageTitle title="Settings" icon={SettingsIcon} hue="blue" scene="settings" centred className="sx-set-head" />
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

/**
 * Community needs the room, so on its tab the picture fades away and what is under it slides up into its place; on the
 * other tabs it comes back the same way. Each tab is its own page, so where the tabs stood is kept here for the next
 * one. Only a tab change is measured, never a scroll, and everything moves by transform and opacity (N41).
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
    // Leaving keeps where the tabs stood in this state; by the time this runs the page may already show the next one.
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
