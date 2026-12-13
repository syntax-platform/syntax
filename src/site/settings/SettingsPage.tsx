import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import {
  SEMA_EXPRESSIONS,
  SEMA_SHAPES,
  SEMA_TAILS,
  type SemaExpressionName,
} from '../sema/bloub'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import { logInfo, logWarn } from '../core/log'
import { Slot } from '../slots/Part'
import type { ColorModePreference } from '../core/theme/colorMode'
import { SettingsSema } from './SettingsSema'
import { ConfirmDialog } from '../ui/dialog'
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
    <>
      <g fill="var(--sx-tint-3)">
        <rect x="22" y="6" width="22" height="20" rx="5" />
        <rect x="49" y="3" width="22" height="20" rx="5" fill="var(--sx-set-layout-warm)" />
        <rect x="76" y="6" width="22" height="20" rx="5" />
        <rect x="22" y="32" width="22" height="20" rx="5" />
        <rect x="49" y="32" width="22" height="20" rx="5" />
      </g>
    </>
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

interface OverflowSwitchRowProps<T extends string> {
  choices: readonly CapsuleChoice<T>[]
  value: T
  onChange: (next: T) => void
  ariaLabel: string
  testId: string
}

function OverflowSwitchRow<T extends string>({
  choices,
  value,
  onChange,
  ariaLabel,
  testId,
}: OverflowSwitchRowProps<T>) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const syncOverflow = useCallback(() => {
    const scroller = wrapRef.current?.querySelector<HTMLElement>('.sx-capsule')
    if (!scroller) return
    const maxScroll = scroller.scrollWidth - scroller.clientWidth
    setCanScrollLeft(scroller.scrollLeft > 2)
    setCanScrollRight(maxScroll - scroller.scrollLeft > 2)
  }, [])

  useEffect(() => {
    const scroller = wrapRef.current?.querySelector<HTMLElement>('.sx-capsule')
    if (!scroller) return

    syncOverflow()

    let settleTimer: number | null = null
    const onScroll = () => {
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer)
      }
      settleTimer = window.setTimeout(() => {
        settleTimer = null
        syncOverflow()
      }, 120)
    }

    const onScrollEnd = () => {
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer)
        settleTimer = null
      }
      syncOverflow()
    }

    scroller.addEventListener('scroll', onScroll, { passive: true })
    scroller.addEventListener('scrollend', onScrollEnd, { passive: true })

    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncOverflow)
      ro.observe(scroller)
    }

    return () => {
      scroller.removeEventListener('scroll', onScroll)
      scroller.removeEventListener('scrollend', onScrollEnd)
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer)
      }
      ro?.disconnect()
    }
  }, [syncOverflow, choices.length, value])

  const scrollByStep = (direction: -1 | 1) => {
    const scroller = wrapRef.current?.querySelector<HTMLElement>('.sx-capsule')
    if (!scroller) return
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    scroller.scrollBy({
      left: direction * 160,
      behavior: reduced ? 'auto' : 'smooth',
    })
  }

  return (
    <div
      ref={wrapRef}
      className="sx-set-overflow-switch"
      data-overflow-left={canScrollLeft ? 'true' : undefined}
      data-overflow-right={canScrollRight ? 'true' : undefined}
      data-testid={`${testId}-overflow`}
    >
      {canScrollLeft && (
        <button
          type="button"
          className="sx-set-overflow-btn is-left sx-pressable"
          aria-label={`Scroll ${ariaLabel.toLowerCase()} left`}
          data-testid={`${testId}-scroll-left`}
          onClick={() => scrollByStep(-1)}
        >
          <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
      <CapsuleControl
        choices={choices}
        value={value}
        onChange={onChange}
        ariaLabel={ariaLabel}
        size="small"
        testId={testId}
      />
      {canScrollRight && (
        <button
          type="button"
          className="sx-set-overflow-btn is-right sx-pressable"
          aria-label={`Scroll ${ariaLabel.toLowerCase()} right`}
          data-testid={`${testId}-scroll-right`}
          onClick={() => scrollByStep(1)}
        >
          <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
    </div>
  )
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
          Appearance and Sound
        </h2>

        <div className="sx-set-list">
          <div className="sx-set-row">
            <div className="sx-set-row-copy">
              <div className="sx-set-row-label">Color Mode</div>
              <p className="sx-set-row-help">Follows your device until you pick light or dark</p>
            </div>
            <div className="sx-set-row-control">
              <CapsuleControl
                choices={COLOR_MODE_CHOICES}
                value={colorMode}
                onChange={handleColorMode}
                ariaLabel="Color Mode"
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

          {COURSE_LAYOUT_CHOICE_OPEN ? (
          <div className="sx-set-row sx-set-layout-row">
            <div className="sx-set-row-copy">
              <div className="sx-set-row-label">Course Page Layout</div>
              <p className="sx-set-row-help">How a course's lessons are laid out. Your progress stays the same.</p>
            </div>
            <div
              className="sx-set-row-control sx-set-layout-options"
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
                    aria-label={option.label}
                    aria-describedby={`settings-course-layout-${option.value}-hint`}
                    aria-checked={chosen}
                    tabIndex={chosen ? 0 : -1}
                    data-testid={`settings-course-layout-${option.value}`}
                    onClick={() => handleCourseLayout(option)}
                    onKeyDown={event => {
                      const { key } = event
                      const forward = key === 'ArrowRight' || key === 'ArrowDown'
                      if (!forward && key !== 'ArrowLeft' && key !== 'ArrowUp') return
                      event.preventDefault()
                      const count = COURSE_LAYOUTS.length
                      const nextIndex = (index + (forward ? 1 : -1) + count) % count
                      const buttons = event.currentTarget.parentElement?.querySelectorAll('button')
                      buttons?.[nextIndex]?.focus()
                      handleCourseLayout(COURSE_LAYOUTS[nextIndex])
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
                  <OverflowSwitchRow
                    choices={shapeChoices}
                    value={prefs.semaShape}
                    onChange={next => handleSemaPatch({ semaShape: next })}
                    ariaLabel="Sema shape"
                    testId="settings-sema-shape"
                  />
                </div>

                <div className="sx-set-sema-row">
                  <div className="sx-set-row-label">Tail</div>
                  <OverflowSwitchRow
                    choices={tailChoices}
                    value={prefs.semaTail}
                    onChange={next => handleSemaPatch({ semaTail: next })}
                    ariaLabel="Sema tail"
                    testId="settings-sema-tail"
                  />
                </div>

                <div className="sx-set-sema-row">
                  <label htmlFor="settings-sema-expression-select" className="sx-set-row-label">
                    Expression
                  </label>
                  <div className="sx-set-select-wrap">
                    <select
                      id="settings-sema-expression-select"
                      className="sx-set-select"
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
                      className="sx-set-select-chevron"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Section 3: Navigation and reset */}
      <section className="sx-set-section" aria-labelledby="set-navigation-heading">
        <h2 id="set-navigation-heading" className="sx-set-section-title">
          Navigation and Reset
        </h2>

        <div className="sx-set-list">
          <div className="sx-set-row">
            <div className="sx-set-row-copy">
              <div className="sx-set-row-label">Where the Syntax Mark Goes</div>
              <p className="sx-set-row-help">Chooses where Syntax in the top bar takes you</p>
            </div>
            <div className="sx-set-row-control sx-set-row-control-pair">
              <CapsuleControl
                choices={LOGO_TARGET_CHOICES}
                value={prefs.logoClickTarget}
                onChange={handleLogoTarget}
                ariaLabel="Where the Syntax Mark Goes"
                testId="settings-mark-target"
              />
              <button
                type="button"
                className="sx-set-reset-inline sx-pressable"
                disabled={!markTargetChanged}
                title={!markTargetChanged ? 'Already set to Home' : undefined}
                aria-label={!markTargetChanged ? 'Reset mark target (already set to Home)' : 'Reset'}
                data-testid="settings-mark-target-reset"
                onClick={handleResetLogoTarget}
              >
                Reset
              </button>
            </div>
          </div>

          <div className="sx-set-row">
            <div className="sx-set-row-copy">
              <div className="sx-set-row-label">Welcome</div>
              <p className="sx-set-row-help">Walk through the first-visit guide with Sema again</p>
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
                Show Welcome Again
              </a>
            </div>
          </div>

          <div className="sx-set-row">
            <div className="sx-set-row-copy">
              <div className="sx-set-row-label">Reset All Settings</div>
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
              <button
                type="button"
                className="sx-btn-outline sx-pressable"
                disabled={atDefaults}
                aria-describedby={atDefaults ? 'set-reset-all-reason' : undefined}
                data-testid="settings-reset-all"
                onClick={() => setConfirmResetOpen(true)}
              >
                Reset All Settings
              </button>
            </div>
          </div>
        </div>
      </section>

      <Slot id="settings.end@1" model={{}} className="sx-settings-end-slot" />

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset All Settings?"
        body="This returns color mode, sounds, Sema, the course page layout and the mark to the way Syntax starts. Your courses stay in your Library."
        confirmLabel="Reset All Settings"
        onConfirm={handleConfirmResetAll}
        onCancel={() => setConfirmResetOpen(false)}
        testId="settings-reset-dialog"
      />
    </section>
  )
}
