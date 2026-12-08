import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SEMA_EXPRESSIONS, SEMA_SHAPES, SEMA_TAILS } from '../sema/bloub'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import { logInfo } from '../log'
import { Slot } from '../slots/Part'
import type { ColorModePreference } from '../theme/colorMode'
import { SettingsSema } from './SettingsSema'
import { ConfirmDialog } from './SettingsStates'
import {
  DEFAULT_LOGO_TARGET,
  isAtDefaultSettings,
  type LogoClickTarget,
  type SitePrefs,
} from './settingsModel'
import './settings.css'

export interface SettingsPageProps {
  colorMode: ColorModePreference
  onChangeColorMode: (next: ColorModePreference) => void
  soundOn: boolean
  onChangeSound: (next: boolean) => void
  prefs: SitePrefs
  onPatchPrefs: (patch: Partial<SitePrefs>) => void
  onResetAllSettings: () => void
  onNavigate: (path: string) => void
}

type SoundChoice = 'on' | 'off'

const COLOR_MODE_CHOICES: readonly CapsuleChoice<ColorModePreference>[] = [
  { value: 'system', label: 'Match device' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const SOUND_CHOICES: readonly CapsuleChoice<SoundChoice>[] = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
]

const SHOW_SEMA_CHOICES: readonly CapsuleChoice<SoundChoice>[] = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
]

const LOGO_TARGET_CHOICES: readonly CapsuleChoice<LogoClickTarget>[] = [
  { value: 'home', label: 'Home' },
  { value: 'library', label: 'Library' },
]

export function SettingsPage({
  colorMode,
  onChangeColorMode,
  soundOn,
  onChangeSound,
  prefs,
  onPatchPrefs,
  onResetAllSettings,
  onNavigate,
}: SettingsPageProps) {
  const [savedMessage, setSavedMessage] = useState<string>('')
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)
  const savedTimerRef = useRef<number | null>(null)

  const announceSaved = useCallback((message = 'Saved') => {
    setSavedMessage(message)
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current)
    }
    savedTimerRef.current = window.setTimeout(() => {
      setSavedMessage('')
      savedTimerRef.current = null
    }, 2400)
  }, [])

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current)
      }
    }
  }, [])

  const shapeChoices = useMemo(
    () => SEMA_SHAPES.map(item => ({ value: item.id, label: item.label })),
    [],
  )
  const tailChoices = useMemo(
    () => SEMA_TAILS.map(item => ({ value: item.id, label: item.label })),
    [],
  )
  const expressionChoices = useMemo(
    () => SEMA_EXPRESSIONS.map(item => ({ value: item.id, label: item.label })),
    [],
  )

  const markTargetChanged = prefs.logoClickTarget !== DEFAULT_LOGO_TARGET
  const atDefaults = isAtDefaultSettings({ colorMode, soundOn, prefs })

  const handleColorMode = (next: ColorModePreference) => {
    onChangeColorMode(next)
    announceSaved('Saved')
    logInfo('settings', 'settings.color_mode_changed', `Color mode changed to ${next}.`, {
      colorMode: next,
    })
  }

  const handleSound = (next: SoundChoice) => {
    const enabled = next === 'on'
    onChangeSound(enabled)
    announceSaved('Saved')
    logInfo('settings', 'settings.sound_changed', `Sounds turned ${next}.`, { soundOn: enabled })
  }

  const handleSemaPatch = (patch: Partial<SitePrefs>) => {
    onPatchPrefs(patch)
    announceSaved('Saved')
    logInfo('settings', 'settings.sema_changed', 'Updated Sema appearance.', patch)
  }

  const handleShowSema = (next: SoundChoice) => {
    const enabled = next === 'on'
    onPatchPrefs({ showSema: enabled })
    announceSaved('Saved')
    logInfo('settings', 'settings.sema_visibility_changed', `Sema turned ${next}.`, {
      showSema: enabled,
    })
  }

  const handleLogoTarget = (next: LogoClickTarget) => {
    onPatchPrefs({ logoClickTarget: next })
    announceSaved('Saved')
    logInfo('settings', 'settings.mark_target_changed', `Mark target set to ${next}.`, {
      logoClickTarget: next,
    })
  }

  const handleResetLogoTarget = () => {
    onPatchPrefs({ logoClickTarget: DEFAULT_LOGO_TARGET })
    announceSaved('Saved')
    logInfo('settings', 'settings.mark_target_reset', 'Mark target reset to Home.')
  }

  const handleConfirmResetAll = () => {
    setConfirmResetOpen(false)
    onResetAllSettings()
    announceSaved('Settings reset')
    logInfo('settings', 'settings.reset_all', 'Reset all settings to defaults.')
  }

  return (
    <section className="sx-set-page sx-set-page-narrow" data-testid="page-settings">
      <header className="sx-set-title-row">
        <h1 className="sx-set-title">Settings</h1>
        <span
          className={`sx-set-saved-note${savedMessage ? ' is-visible' : ''}`}
          role="status"
          aria-live="polite"
          data-testid="settings-saved-status"
        >
          {savedMessage}
        </span>
      </header>

      {/* Section 1: Appearance and sound */}
      <section className="sx-set-section" aria-labelledby="set-appearance-heading">
        <h2 id="set-appearance-heading" className="sx-set-section-title">
          Appearance and sound
        </h2>

        <div className="sx-set-list">
          <div className="sx-set-row">
            <div className="sx-set-row-copy">
              <div className="sx-set-row-label">Color mode</div>
              <p className="sx-set-row-help">Follows your device until you pick light or dark</p>
            </div>
            <div className="sx-set-row-control">
              <CapsuleControl
                choices={COLOR_MODE_CHOICES}
                value={colorMode}
                onChange={handleColorMode}
                ariaLabel="Color mode"
                testId="settings-color-mode"
              />
            </div>
          </div>

          <div className="sx-set-row">
            <div className="sx-set-row-copy">
              <div className="sx-set-row-label">Sounds</div>
              <p className="sx-set-row-help">Plays short chimes during lessons</p>
            </div>
            <div className="sx-set-row-control">
              <CapsuleControl
                choices={SOUND_CHOICES}
                value={soundOn ? 'on' : 'off'}
                onChange={handleSound}
                ariaLabel="Sounds"
                testId="settings-sound"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Sema */}
      <section className="sx-set-section" aria-labelledby="set-sema-heading">
        <h2 id="set-sema-heading" className="sx-set-section-title">
          Sema
        </h2>

        <div className="sx-set-list">
          <div className="sx-set-row">
            <div className="sx-set-row-copy">
              <div className="sx-set-row-label">Show Sema</div>
              <p className="sx-set-row-help">Shows Sema on Home, Welcome, and course pages</p>
            </div>
            <div className="sx-set-row-control">
              <CapsuleControl
                choices={SHOW_SEMA_CHOICES}
                value={prefs.showSema ? 'on' : 'off'}
                onChange={handleShowSema}
                ariaLabel="Show Sema"
                testId="settings-show-sema"
              />
            </div>
          </div>

          {prefs.showSema && (
            <div className="sx-set-sema-layout">
              <SettingsSema
                shape={prefs.semaShape}
                tail={prefs.semaTail}
                expression={prefs.semaExpression}
              />

              <div className="sx-set-sema-controls">
                <div className="sx-set-sema-row">
                  <div className="sx-set-row-label">Shape</div>
                  <CapsuleControl
                    choices={shapeChoices}
                    value={prefs.semaShape}
                    onChange={next => handleSemaPatch({ semaShape: next })}
                    ariaLabel="Sema shape"
                    size="small"
                    testId="settings-sema-shape"
                  />
                </div>

                <div className="sx-set-sema-row">
                  <div className="sx-set-row-label">Tail</div>
                  <CapsuleControl
                    choices={tailChoices}
                    value={prefs.semaTail}
                    onChange={next => handleSemaPatch({ semaTail: next })}
                    ariaLabel="Sema tail"
                    size="small"
                    testId="settings-sema-tail"
                  />
                </div>

                <div className="sx-set-sema-row">
                  <div className="sx-set-row-label">Expression</div>
                  <CapsuleControl
                    choices={expressionChoices}
                    value={prefs.semaExpression}
                    onChange={next => handleSemaPatch({ semaExpression: next })}
                    ariaLabel="Sema expression"
                    size="small"
                    testId="settings-sema-expression"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Section 3: Navigation and reset */}
      <section className="sx-set-section" aria-labelledby="set-navigation-heading">
        <h2 id="set-navigation-heading" className="sx-set-section-title">
          Navigation and reset
        </h2>

        <div className="sx-set-list">
          <div className="sx-set-row">
            <div className="sx-set-row-copy">
              <div className="sx-set-row-label">What the mark opens</div>
              <p className="sx-set-row-help">Chooses where Syntax in the top bar takes you</p>
            </div>
            <div className="sx-set-row-control sx-set-row-control-pair">
              <CapsuleControl
                choices={LOGO_TARGET_CHOICES}
                value={prefs.logoClickTarget}
                onChange={handleLogoTarget}
                ariaLabel="What the mark opens"
                testId="settings-mark-target"
              />
              <button
                type="button"
                className="sx-set-reset-inline sx-pressable"
                disabled={!markTargetChanged}
                data-testid="settings-mark-target-reset"
                onClick={handleResetLogoTarget}
              >
                Reset
              </button>
            </div>
          </div>

          <div className="sx-set-row">
            <div className="sx-set-row-copy">
              <div className="sx-set-row-label">Welcome page</div>
              <p className="sx-set-row-help">See the first-visit screen again</p>
            </div>
            <div className="sx-set-row-control">
              <a
                href="#/welcome?from=settings"
                className="sx-btn-outline sx-pressable"
                data-testid="settings-see-welcome"
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  onNavigate('/welcome?from=settings')
                }}
              >
                See the welcome page again
              </a>
            </div>
          </div>

          <div className="sx-set-row">
            <div className="sx-set-row-copy">
              <div className="sx-set-row-label">Reset all settings</div>
              <p className="sx-set-row-help">
                Returns color mode, sounds, Sema, and the mark to how Syntax came
              </p>
            </div>
            <div className="sx-set-row-control">
              <button
                type="button"
                className="sx-btn-outline sx-pressable"
                disabled={atDefaults}
                data-testid="settings-reset-all"
                onClick={() => setConfirmResetOpen(true)}
              >
                Reset all settings
              </button>
            </div>
          </div>
        </div>
      </section>

      <Slot id="settings.end@1" model={{}} className="sx-settings-end-slot" />

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset all settings?"
        body="This returns color mode, sounds, Sema, and what the mark opens to how Syntax came. Your courses and progress are kept."
        confirmLabel="Reset all settings"
        onConfirm={handleConfirmResetAll}
        onCancel={() => setConfirmResetOpen(false)}
        testId="settings-reset-dialog"
      />
    </section>
  )
}
