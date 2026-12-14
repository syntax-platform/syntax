import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import {
  BookOpen,
  Check,
  ChevronDown,
  Compass,
  Home,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react'
import {
  SEMA_EXPRESSIONS,
  SEMA_SHAPES,
  SEMA_TAILS,
  type SemaExpressionName,
} from '../sema/bloub'
import { logInfo, logWarn } from '../core/log'
import { Slot } from '../slots/Part'
import type { ColorModePreference } from '../core/theme/colorMode'
import { SettingsSema } from './SettingsSema'
import { ConfirmDialog } from '../ui/dialog'
import { Island, IslandHeader } from '../ui/island'
import { dipKey, Key } from '../ui/key'
import {
  DEFAULT_LOGO_TARGET,
  isAtDefaultSettings,
  type LogoClickTarget,
  type SitePrefs,
} from './settingsModel'
import { COURSE_LAYOUT_CHOICE_OPEN, COURSE_LAYOUTS, type CourseLayout } from '../course/courseLayout'
import './settings.css'

export interface SettingsPageProps {
  colorMode: ColorModePreference
  onChangeColorMode: (next: ColorModePreference) => boolean | void
  soundOn: boolean
  onChangeSound: (next: boolean) => boolean | void
  prefs: SitePrefs
  onPatchPrefs: (patch: Partial<SitePrefs>) => boolean | void
  onResetAllSettings: () => boolean | void
  onNotice?: (message: string) => void
  onNavigate: (path: string) => void
}

type SoundChoice = 'on' | 'off'

const COLOR_MODE_OPTIONS: readonly { value: ColorModePreference; label: string }[] = [
  { value: 'system', label: 'Match device' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

function ColorModeArt({ mode }: { mode: ColorModePreference }) {
  if (mode === 'light') {
    return (
      <svg className="sx-set-mode-art" viewBox="0 0 132 68" aria-hidden="true">
        <rect x="1" y="1" width="130" height="66" rx="11" fill="#ffffff" stroke="#d5dae2" strokeWidth="2" />
        <rect x="12" y="12" width="38" height="8" rx="4" fill="#1d55ee" />
        <rect x="12" y="28" width="108" height="10" rx="5" fill="#eaecef" />
        <rect x="12" y="44" width="68" height="10" rx="5" fill="#dfe3e8" />
        <circle cx="110" cy="16" r="6" fill="#f0b52e" />
      </svg>
    )
  }
  if (mode === 'dark') {
    return (
      <svg className="sx-set-mode-art" viewBox="0 0 132 68" aria-hidden="true">
        <rect x="1" y="1" width="130" height="66" rx="11" fill="#15171d" stroke="#343a46" strokeWidth="2" />
        <rect x="12" y="12" width="38" height="8" rx="4" fill="#5c8bff" />
        <rect x="12" y="28" width="108" height="10" rx="5" fill="#262a34" />
        <rect x="12" y="44" width="68" height="10" rx="5" fill="#323845" />
        <path d="M113 13a5.5 5.5 0 1 0 3 9.5 4.6 4.6 0 0 1-3-9.5Z" fill="#e8c35b" />
      </svg>
    )
  }
  return (
    <svg className="sx-set-mode-art" viewBox="0 0 132 68" aria-hidden="true">
      <defs>
        <clipPath id="sx-mode-half-right">
          <rect x="66" y="0" width="66" height="68" />
        </clipPath>
      </defs>
      <rect x="1" y="1" width="130" height="66" rx="11" fill="#ffffff" stroke="#d5dae2" strokeWidth="2" />
      <rect x="12" y="12" width="36" height="8" rx="4" fill="#1d55ee" />
      <rect x="12" y="28" width="108" height="10" rx="5" fill="#eaecef" />
      <rect x="12" y="44" width="68" height="10" rx="5" fill="#dfe3e8" />
      <g clipPath="url(#sx-mode-half-right)">
        <rect x="1" y="1" width="130" height="66" rx="11" fill="#15171d" stroke="#343a46" strokeWidth="2" />
        <rect x="12" y="28" width="108" height="10" rx="5" fill="#262a34" />
        <rect x="12" y="44" width="68" height="10" rx="5" fill="#323845" />
        <rect x="80" y="12" width="36" height="8" rx="4" fill="#5c8bff" />
      </g>
      <line x1="66" y1="2" x2="66" y2="66" stroke="#808794" strokeWidth="1.5" strokeOpacity="0.45" />
    </svg>
  )
}

const COURSE_LAYOUT_DRAWINGS: Record<CourseLayout, ReactNode> = {
  map: (
    <>
      <path d="M60 8 C60 20 80 20 80 30 C80 40 60 40 60 50" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      <circle cx="60" cy="9" r="7" fill="currentColor" />
      <circle cx="80" cy="30" r="8" fill="var(--sx-set-layout-warm)" stroke="currentColor" strokeWidth="2" />
      <circle cx="60" cy="50" r="7" fill="var(--sx-tint-3)" />
    </>
  ),
  board: (
    <g fill="var(--sx-tint-3)">
      <rect x="22" y="6" width="22" height="20" rx="5" />
      <rect x="49" y="3" width="22" height="20" rx="5" fill="var(--sx-set-layout-warm)" />
      <rect x="76" y="6" width="22" height="20" rx="5" />
      <rect x="22" y="32" width="22" height="20" rx="5" />
      <rect x="49" y="32" width="22" height="20" rx="5" />
    </g>
  ),
  shelf: (
    <>
      <g fill="var(--sx-tint-3)">
        <rect x="6" y="14" width="26" height="32" rx="6" />
        <rect x="88" y="14" width="26" height="32" rx="6" />
      </g>
      <rect x="40" y="6" width="40" height="46" rx="7" fill="var(--sx-set-layout-warm)" stroke="currentColor" strokeWidth="2" />
    </>
  ),
  next: (
    <>
      <rect x="14" y="4" width="92" height="30" rx="7" fill="var(--sx-set-layout-warm)" stroke="currentColor" strokeWidth="2" />
      <g fill="var(--sx-tint-3)">
        <rect x="14" y="40" width="16" height="14" rx="4" />
        <rect x="33" y="40" width="16" height="14" rx="4" />
        <rect x="52" y="40" width="16" height="14" rx="4" />
        <rect x="71" y="40" width="16" height="14" rx="4" />
        <rect x="90" y="40" width="16" height="14" rx="4" />
      </g>
    </>
  ),
}

function showChoiceEnter(event: KeyboardEvent<HTMLButtonElement>) {
  if (event.key === 'Enter' && !event.repeat) dipKey(event.currentTarget)
}

export function SettingsPage({
  colorMode,
  onChangeColorMode,
  soundOn,
  onChangeSound,
  prefs,
  onPatchPrefs,
  onResetAllSettings,
  onNotice,
  onNavigate,
}: SettingsPageProps) {
  const [savedMessage, setSavedMessage] = useState<string>('')
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)
  const savedTimerRef = useRef<number | null>(null)

  const announceSaved = useCallback((saved: boolean | void, message = 'Saved') => {
    if (saved === false) {
      message = 'Could not save all changes. Check your browser settings and try again.'
      logWarn('settings', 'settings.save_failed', message)
      onNotice?.(message)
    }
    setSavedMessage(message)
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current)
    }
    savedTimerRef.current = window.setTimeout(() => {
      setSavedMessage('')
      savedTimerRef.current = null
    }, 2400)
  }, [onNotice])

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

  const activeShapeLabel = useMemo(
    () => shapeChoices.find(item => item.value === prefs.semaShape)?.label ?? prefs.semaShape,
    [shapeChoices, prefs.semaShape],
  )
  const activeTailLabel = useMemo(
    () => tailChoices.find(item => item.value === prefs.semaTail)?.label ?? prefs.semaTail,
    [tailChoices, prefs.semaTail],
  )
  const activeExpressionLabel = useMemo(
    () => expressionChoices.find(item => item.value === prefs.semaExpression)?.label ?? prefs.semaExpression,
    [expressionChoices, prefs.semaExpression],
  )

  const markTargetChanged = prefs.logoClickTarget !== DEFAULT_LOGO_TARGET
  const atDefaults = isAtDefaultSettings({ colorMode, soundOn, prefs })

  const handleColorMode = (next: ColorModePreference) => {
    announceSaved(onChangeColorMode(next))
    logInfo('settings', 'settings.color_mode_changed', `Color mode changed to ${next}.`, {
      colorMode: next,
    })
  }

  const handleSound = (next: SoundChoice) => {
    const enabled = next === 'on'
    announceSaved(onChangeSound(enabled))
    logInfo('settings', 'settings.sound_changed', `Sounds turned ${next}.`, { soundOn: enabled })
  }

  const handleCourseLayout = ({ value: courseLayout, label }: (typeof COURSE_LAYOUTS)[number]) => {
    if (courseLayout === prefs.courseLayout) return
    announceSaved(onPatchPrefs({ courseLayout }))
    logInfo('settings', 'settings.course_layout_changed', `Course page layout set to ${label}.`, { courseLayout })
  }

  const handleSemaPatch = (patch: Partial<SitePrefs>) => {
    announceSaved(onPatchPrefs(patch))
    logInfo('settings', 'settings.sema_changed', 'Updated Sema appearance.', patch)
  }

  const handleShowSema = (next: SoundChoice) => {
    const enabled = next === 'on'
    announceSaved(onPatchPrefs({ showSema: enabled }))
    logInfo('settings', 'settings.sema_visibility_changed', `Sema turned ${next}.`, {
      showSema: enabled,
    })
  }

  const handleLogoTarget = (next: LogoClickTarget) => {
    announceSaved(onPatchPrefs({ logoClickTarget: next }))
    logInfo('settings', 'settings.mark_target_changed', `Mark target set to ${next}.`, {
      logoClickTarget: next,
    })
  }

  const handleResetLogoTarget = () => {
    announceSaved(onPatchPrefs({ logoClickTarget: DEFAULT_LOGO_TARGET }))
    logInfo('settings', 'settings.mark_target_reset', 'Mark target reset to Home.')
  }

  const handleConfirmResetAll = () => {
    setConfirmResetOpen(false)
    announceSaved(onResetAllSettings(), 'Settings reset')
    logInfo('settings', 'settings.reset_all', 'Reset all settings to defaults.')
  }

  return (
    <section className="sx-set-page sx-set-page-narrow" data-testid="page-settings">
      <header className="sx-set-head">
        <div className="sx-set-title-row">
          <h1 className="sx-set-title">Settings</h1>
          <span
            className={`sx-set-saved-note${savedMessage ? ' is-visible' : ''}`}
            role="status"
            aria-live="polite"
            data-testid="settings-saved-status"
          >
            {savedMessage}
          </span>
        </div>
        <p className="sx-set-subtitle">
          Every choice saves right away on this device.
        </p>
      </header>

      <div className="sx-island-stack">
        {/* Thick tab 1: Appearance and Sound */}
        <Island aria-labelledby="set-appearance-heading" className="sx-set-island">
          <IslandHeader
            title="Appearance and Sound"
            titleId="set-appearance-heading"
            subtitle="Pick your look and lesson chimes"
          />

          <div className="sx-set-group">
            <div className="sx-set-block">
              <div className="sx-set-row-copy">
                <div className="sx-set-row-label">Color Mode</div>
                <p className="sx-set-row-help">Follows your device until you pick light or dark</p>
              </div>
              <div
                className="sx-set-mode-grid"
                role="group"
                aria-label="Color Mode"
                data-testid="settings-color-mode"
              >
                {COLOR_MODE_OPTIONS.map(option => {
                  const chosen = colorMode === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      className="sx-key-choice sx-set-mode-tile"
                      data-layout="tile"
                      aria-pressed={chosen}
                      onKeyDown={showChoiceEnter}
                      onClick={() => handleColorMode(option.value)}
                    >
                      <ColorModeArt mode={option.value} />
                      {chosen && (
                        <span className="sx-set-tile-tick" aria-hidden="true">
                          <Check size={13} strokeWidth={3} />
                        </span>
                      )}
                      {option.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="sx-set-row">
              <div className="sx-set-row-copy">
                <div className="sx-set-row-label">Sounds</div>
                <p className="sx-set-row-help">Plays short chimes during lessons</p>
              </div>
              <div
                className="sx-set-choice-pair"
                role="group"
                aria-label="Sounds"
                data-testid="settings-sound"
              >
                <button
                  type="button"
                  className="sx-key-choice"
                  aria-pressed={soundOn}
                  onKeyDown={showChoiceEnter}
                  onClick={() => handleSound('on')}
                >
                  <Volume2 size={16} strokeWidth={2} aria-hidden="true" />
                  On
                </button>
                <button
                  type="button"
                  className="sx-key-choice"
                  aria-pressed={!soundOn}
                  onKeyDown={showChoiceEnter}
                  onClick={() => handleSound('off')}
                >
                  <VolumeX size={16} strokeWidth={2} aria-hidden="true" />
                  Off
                </button>
              </div>
            </div>

            {COURSE_LAYOUT_CHOICE_OPEN ? (
              <div className="sx-set-block sx-set-block-divided">
                <div className="sx-set-row-copy">
                  <div className="sx-set-row-label">Course Page Layout</div>
                  <p className="sx-set-row-help">How a course's lessons are laid out. Your progress stays the same.</p>
                </div>
                <div
                  className="sx-set-layout-options"
                  role="radiogroup"
                  aria-label="Course Page Layout"
                  data-testid="settings-course-layout"
                >
                  {COURSE_LAYOUTS.map((option, index) => {
                    const chosen = prefs.courseLayout === option.value
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        className="sx-key-choice sx-set-layout-tile"
                        data-layout="tile"
                        aria-label={option.label}
                        aria-describedby={`settings-course-layout-${option.value}-hint`}
                        aria-checked={chosen}
                        tabIndex={chosen ? 0 : -1}
                        data-testid={`settings-course-layout-${option.value}`}
                        onClick={() => handleCourseLayout(option)}
                        onKeyDown={event => {
                          showChoiceEnter(event)
                          const { key } = event
                          const forward = key === 'ArrowRight' || key === 'ArrowDown'
                          if (!forward && key !== 'ArrowLeft' && key !== 'ArrowUp') return
                          event.preventDefault()
                          const count = COURSE_LAYOUTS.length
                          const nextIndex = (index + (forward ? 1 : -1) + count) % count
                          const buttons = event.currentTarget.parentElement?.querySelectorAll('button')
                          buttons?.[nextIndex]?.focus()
                          handleCourseLayout(COURSE_LAYOUTS[nextIndex]!)
                        }}
                      >
                        <svg viewBox="0 0 120 58" aria-hidden="true">
                          {COURSE_LAYOUT_DRAWINGS[option.value]}
                        </svg>
                        {option.label}
                        <small id={`settings-course-layout-${option.value}-hint`}>{option.hint}</small>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </Island>

        {/* Thick tab 2: Sema */}
        <Island aria-labelledby="set-sema-heading" className="sx-set-island">
          <IslandHeader
            title="Sema"
            titleId="set-sema-heading"
            subtitle="Shows Sema on Home, Welcome, and course pages"
            action={
              <div
                className="sx-set-choice-pair"
                role="group"
                aria-label="Show Sema"
                data-testid="settings-show-sema"
              >
                <button
                  type="button"
                  className="sx-key-choice"
                  data-size="compact"
                  aria-pressed={prefs.showSema}
                  onKeyDown={showChoiceEnter}
                  onClick={() => handleShowSema('on')}
                >
                  On
                </button>
                <button
                  type="button"
                  className="sx-key-choice"
                  data-size="compact"
                  aria-pressed={!prefs.showSema}
                  onKeyDown={showChoiceEnter}
                  onClick={() => handleShowSema('off')}
                >
                  Off
                </button>
              </div>
            }
          />

          {prefs.showSema && (
            <div className="sx-set-sema-studio">
              <div className="sx-set-sema-column">
                <SettingsSema
                  shape={prefs.semaShape}
                  tail={prefs.semaTail}
                  expression={prefs.semaExpression}
                />
                <p className="sx-set-sema-caption" aria-hidden="true">
                  {activeShapeLabel} · {activeTailLabel} · {activeExpressionLabel}
                </p>
              </div>

              <div className="sx-set-sema-controls">
                <div className="sx-set-sema-row" data-testid="settings-sema-shape-overflow">
                  <div className="sx-set-row-label">Shape</div>
                  <div
                    className="sx-set-choice-grid"
                    role="group"
                    aria-label="Sema shape"
                    data-testid="settings-sema-shape"
                  >
                    {shapeChoices.map(choice => {
                      const chosen = prefs.semaShape === choice.value
                      return (
                        <button
                          key={choice.value}
                          type="button"
                          className="sx-key-choice"
                          data-size="compact"
                          aria-pressed={chosen}
                          onKeyDown={showChoiceEnter}
                          onClick={() => handleSemaPatch({ semaShape: choice.value })}
                        >
                          {choice.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="sx-set-sema-row" data-testid="settings-sema-tail-overflow">
                  <div className="sx-set-row-label">Tail</div>
                  <div
                    className="sx-set-choice-grid"
                    role="group"
                    aria-label="Sema tail"
                    data-testid="settings-sema-tail"
                  >
                    {tailChoices.map(choice => {
                      const chosen = prefs.semaTail === choice.value
                      return (
                        <button
                          key={choice.value}
                          type="button"
                          className="sx-key-choice"
                          data-size="compact"
                          aria-pressed={chosen}
                          onKeyDown={showChoiceEnter}
                          onClick={() => handleSemaPatch({ semaTail: choice.value })}
                        >
                          {choice.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="sx-set-sema-row">
                  <label htmlFor="settings-sema-expression-select" className="sx-set-row-label">
                    Expression
                  </label>
                  <div className="sx-key-select-wrap">
                    <select
                      id="settings-sema-expression-select"
                      className="sx-key-select"
                      value={prefs.semaExpression}
                      aria-label="Sema expression"
                      data-testid="settings-sema-expression"
                      onChange={event =>
                        handleSemaPatch({
                          semaExpression: event.target.value as SemaExpressionName,
                        })
                      }
                    >
                      {expressionChoices.map(choice => (
                        <option key={choice.value} value={choice.value}>
                          {choice.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={16}
                      strokeWidth={2}
                      className="sx-key-select-chevron"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </Island>

        {/* Thick tab 3: Navigation and Welcome */}
        <Island aria-labelledby="set-navigation-heading" className="sx-set-island">
          <IslandHeader
            title="Navigation and Welcome"
            titleId="set-navigation-heading"
            subtitle="Where Syntax takes you first"
          />

          <div className="sx-set-group">
            <div className="sx-set-row">
              <div className="sx-set-row-copy">
                <div className="sx-set-row-label">Where the Syntax Mark Goes</div>
                <p className="sx-set-row-help">Chooses where Syntax in the top bar takes you</p>
              </div>
              <div className="sx-set-row-control sx-set-row-control-pair">
                <div
                  className="sx-set-choice-pair"
                  role="group"
                  aria-label="Where the Syntax Mark Goes"
                  data-testid="settings-mark-target"
                >
                  <button
                    type="button"
                    className="sx-key-choice"
                    aria-pressed={prefs.logoClickTarget === 'home'}
                    onKeyDown={showChoiceEnter}
                    onClick={() => handleLogoTarget('home')}
                  >
                    <Home size={16} strokeWidth={2} aria-hidden="true" />
                    Home
                  </button>
                  <button
                    type="button"
                    className="sx-key-choice"
                    aria-pressed={prefs.logoClickTarget === 'library'}
                    onKeyDown={showChoiceEnter}
                    onClick={() => handleLogoTarget('library')}
                  >
                    <BookOpen size={16} strokeWidth={2} aria-hidden="true" />
                    Library
                  </button>
                </div>
                <Key
                  tone="quiet"
                  size="small"
                  width="words"
                  disabled={!markTargetChanged}
                  title={!markTargetChanged ? 'Already set to Home' : undefined}
                  aria-label={!markTargetChanged ? 'Reset mark target (already set to Home)' : 'Reset'}
                  data-testid="settings-mark-target-reset"
                  onClick={handleResetLogoTarget}
                >
                  Reset
                </Key>
              </div>
            </div>

            <div className="sx-set-row">
              <div className="sx-set-row-copy">
                <div className="sx-set-row-label">Welcome</div>
                <p className="sx-set-row-help">Walk through the first-visit guide with Sema again</p>
              </div>
              <div className="sx-set-row-control">
                <Key
                  tone="quiet"
                  size="small"
                  width="words"
                  href="#/welcome?from=settings"
                  data-testid="settings-see-welcome"
                  onClick={event => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                    event.preventDefault()
                    onNavigate('/welcome?from=settings')
                  }}
                >
                  <Compass size={16} strokeWidth={2} aria-hidden="true" />
                  Show Welcome Again
                </Key>
              </div>
            </div>
          </div>
        </Island>

        {/* Thick tab 4: Reset */}
        <Island aria-labelledby="set-reset-heading" className="sx-set-island">
          <div className="sx-set-reset-row">
            <div className="sx-set-row-copy">
              <h2 id="set-reset-heading" className="sx-set-row-label">
                Reset All Settings
              </h2>
              <p className="sx-set-row-help">
                Returns color mode, sounds, Sema, the course page layout and the mark to the way Syntax starts
              </p>
              {atDefaults && (
                <p
                  id="set-reset-all-reason"
                  className="sx-set-row-reason"
                  data-testid="settings-reset-all-reason"
                >
                  Already the Defaults
                </p>
              )}
            </div>
            <div className="sx-set-row-control">
              <Key
                tone="danger"
                size="small"
                width="words"
                disabled={atDefaults}
                aria-describedby={atDefaults ? 'set-reset-all-reason' : undefined}
                data-testid="settings-reset-all"
                onClick={() => setConfirmResetOpen(true)}
              >
                <RotateCcw size={16} strokeWidth={2} aria-hidden="true" />
                Reset All Settings
              </Key>
            </div>
          </div>
        </Island>
      </div>

      <Slot id="settings.end@1" model={{}} className="sx-settings-end-slot" />

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset All Settings?"
        body="This returns color mode, sounds, Sema, the course page layout and the mark to the way Syntax starts. Your courses stay in your Library."
        confirmLabel="Reset All Settings"
        confirmTone="danger"
        onConfirm={handleConfirmResetAll}
        onCancel={() => setConfirmResetOpen(false)}
        testId="settings-reset-dialog"
      />
    </section>
  )
}
