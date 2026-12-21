// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ../library/carousel/LICENCE):
//   vendor/osu/osu/osu.Game/Overlays/SettingsPanel.cs (left-edge slide-over 600ms OutQuint, Purple dark surface)
//   vendor/osu/osu/osu.Game/Overlays/SettingsOverlay.cs (sectioned settings drawer over dimmed screen)
//   vendor/osu/osu/osu.Game/Overlays/Settings/SettingsSidebar.cs (70px left vertical icon rail + bottom back button)
// Renders Syntax's real General, Appearance, Sound, Labs, and Account settings inside the osu! slide-over drawer
// (and uses Syntax's swipe-down Sheet on phone so mobile pop-up swipe ergonomics stay consistent).

import { ArrowLeft, FlaskConical, Palette, Play, Sliders, User, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState, type ComponentType } from 'react'
import { LAB_LIST, setLabEnabled, useAllLabs } from '../core/labs'
import type { ColorModePreference } from '../core/theme/colorMode'
import { Sheet } from '../ui/sheet'
import { usePhone } from '../ui/useMedia'
import { playIntroNow, readIntroOnOpen, writeIntroOnOpen } from '../welcome/welcomeIntro'

export interface SettingsOverlayProps {
  open: boolean
  colorMode: ColorModePreference
  soundOn: boolean
  onChangeColorMode: (mode: ColorModePreference) => void
  onChangeSound: (next: boolean) => void
  onNavigate: (path: string) => void
  onClose: () => void
}

type SectionId = 'general' | 'appearance' | 'sound' | 'labs' | 'account'

const SECTIONS: readonly { id: SectionId; label: string; icon: ComponentType<{ size?: number; strokeWidth?: number }> }[] = [
  { id: 'general', label: 'General', icon: Sliders },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'sound', label: 'Sound', icon: Volume2 },
  { id: 'labs', label: 'Labs', icon: FlaskConical },
  { id: 'account', label: 'Account', icon: User },
]

export function SettingsOverlay({
  open,
  colorMode,
  soundOn,
  onChangeColorMode,
  onChangeSound,
  onNavigate,
  onClose,
}: SettingsOverlayProps) {
  const phone = usePhone()
  const labs = useAllLabs()
  const [activeSection, setActiveSection] = useState<SectionId>('general')
  const [introOnOpen, setIntroOnOpen] = useState(readIntroOnOpen)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    setIntroOnOpen(readIntroOnOpen())
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [open, onClose])

  const jumpTo = (id: SectionId) => {
    setActiveSection(id)
    const target = scrollRef.current?.querySelector(`[data-settings-section="${id}"]`)
    if (target instanceof HTMLElement && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const sectionsBody = (
    <div ref={scrollRef} className="osu-settings-scroll">
      <div className="osu-settings-header">
        <h2 className="osu-settings-title">Settings</h2>
        <p className="osu-settings-subtitle">Change the way Syntax looks, sounds, and behaves.</p>
      </div>

      <section className="osu-settings-section" data-settings-section="general">
        <h3 className="osu-settings-section-title">General</h3>
        <label className="osu-settings-toggle">
          <span className="osu-settings-toggle-copy">
            <span className="osu-settings-label">Play Intro When Syntax Opens</span>
            <span className="osu-settings-desc">Plays on fresh open, never on page refresh.</span>
          </span>
          <input
            type="checkbox"
            checked={introOnOpen}
            onChange={event => {
              const next = event.target.checked
              writeIntroOnOpen(next)
              setIntroOnOpen(next)
            }}
          />
        </label>
        <button
          type="button"
          className="osu-settings-action"
          onClick={() => {
            onClose()
            playIntroNow(true, 'full')
          }}
        >
          <Play size={14} fill="currentColor" strokeWidth={0} aria-hidden="true" />
          Play Intro Now
        </button>
      </section>

      <section className="osu-settings-section" data-settings-section="appearance">
        <h3 className="osu-settings-section-title">Appearance</h3>
        <div className="osu-settings-segmented" role="radiogroup" aria-label="Theme">
          {(['system', 'light', 'dark'] as const).map(mode => (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={colorMode === mode}
              className="osu-settings-seg-btn"
              data-active={colorMode === mode || undefined}
              onClick={() => onChangeColorMode(mode)}
            >
              {mode[0]!.toUpperCase() + mode.slice(1)}
            </button>
          ))}
        </div>
      </section>

      <section className="osu-settings-section" data-settings-section="sound">
        <h3 className="osu-settings-section-title">Sound</h3>
        <label className="osu-settings-toggle">
          <span className="osu-settings-toggle-copy">
            <span className="osu-settings-label">Lesson &amp; Intro Sound</span>
            <span className="osu-settings-desc">Audio feedback in lessons and the opening intro.</span>
          </span>
          <input
            type="checkbox"
            checked={soundOn}
            onChange={event => onChangeSound(event.target.checked)}
          />
        </label>
      </section>

      <section className="osu-settings-section" data-settings-section="labs">
        <h3 className="osu-settings-section-title">Labs</h3>
        {LAB_LIST.map(lab => (
          <label key={lab.id} className="osu-settings-toggle">
            <span className="osu-settings-toggle-copy">
              <span className="osu-settings-label">{lab.title}</span>
              <span className="osu-settings-desc">{lab.description}</span>
            </span>
            <input
              type="checkbox"
              checked={labs[lab.id]}
              data-testid={`osu-settings-lab-${lab.id}`}
              onChange={event => setLabEnabled(lab.id, event.target.checked)}
            />
          </label>
        ))}
      </section>

      <section className="osu-settings-section" data-settings-section="account">
        <h3 className="osu-settings-section-title">More Settings</h3>
        <div className="osu-settings-links">
          <button
            type="button"
            className="osu-settings-action"
            onClick={() => {
              onClose()
              onNavigate('/settings/courses')
            }}
          >
            Manage Courses
          </button>
          <button
            type="button"
            className="osu-settings-action"
            onClick={() => {
              onClose()
              onNavigate('/settings')
            }}
          >
            Open Full Settings
          </button>
        </div>
      </section>
    </div>
  )

  if (phone) {
    return (
      <Sheet open={open} onClose={onClose} title="Settings" testId="osu-settings-overlay">
        <div className="osu-settings-phone-wrap">{sectionsBody}</div>
      </Sheet>
    )
  }

  return (
    <div
      className="osu-settings-overlay"
      data-open={open || undefined}
      aria-hidden={!open}
      role="dialog"
      aria-modal={open ? 'true' : undefined}
      aria-label="Settings"
      data-testid="osu-settings-overlay"
    >
      <div className="osu-settings-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="osu-settings-drawer">
        <nav className="osu-settings-sidebar" aria-label="Settings Sections">
          <div className="osu-settings-sidebar-icons">
            {SECTIONS.map(section => {
              const Icon = section.icon
              return (
                <button
                  key={section.id}
                  type="button"
                  className="osu-settings-rail-btn"
                  data-active={activeSection === section.id || undefined}
                  aria-label={section.label}
                  title={section.label}
                  tabIndex={open ? 0 : -1}
                  onClick={() => jumpTo(section.id)}
                >
                  <Icon size={19} strokeWidth={2.1} />
                </button>
              )
            })}
          </div>
          <button
            type="button"
            className="osu-settings-rail-btn osu-settings-rail-close"
            aria-label="Close Settings"
            title="Close Settings"
            tabIndex={open ? 0 : -1}
            onClick={onClose}
            data-testid="osu-settings-close"
          >
            <ArrowLeft size={19} strokeWidth={2.3} />
          </button>
        </nav>
        <div className="osu-settings-panel">{sectionsBody}</div>
      </div>
    </div>
  )
}
