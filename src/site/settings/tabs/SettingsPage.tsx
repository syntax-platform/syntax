import { useEffect, useRef, type ReactNode } from 'react'
import { getChannel, type SyntaxChannel } from '../../core/channel'
import type { ColorModePreference } from '../../core/theme/colorMode'
import { openCreateAfterMove } from '../../create/createSheetState'
import type { SitePrefs } from '../settingsModel'
import { AboutSection } from './AboutSection'
import { CommunitySection } from './CommunitySection'
import { CoursesSection } from './CoursesSection'
import { GeneralSection } from './GeneralSection'
import { LabsSection } from './LabsSection'
import './settingsPage.css'

export type SettingsSection = 'general' | 'labs' | 'about' | 'courses' | 'community' | 'ai'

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

/**
 * Nothing here is a tab: Settings is one page from Look and Sound to About, and Your Courses and
 * Community are places of their own, entered from Home or the menu. The bar says which one this is.
 */
export function SettingsPage(props: SettingsPageProps) {
  const { section, channel, onNavigate, onNotice } = props
  const labs = useRef<HTMLDivElement>(null)
  const about = useRef<HTMLDivElement>(null)
  const place = section === 'courses' || section === 'community' ? section : 'settings'
  // AI moved to Create; an old link to it opens Create on Your AI, over Home.
  useEffect(() => {
    if (section !== 'ai') return
    openCreateAfterMove('settings', 'ai', '/')
    onNavigate('/')
  }, [section, onNavigate])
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
