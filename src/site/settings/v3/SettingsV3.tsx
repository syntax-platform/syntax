import { useCallback, useEffect, useId, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Hash,
  Home,
  Pin,
  Plus,
  School,
  Users,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react'
import { SEMA_EXPRESSIONS, SEMA_SHAPES, SEMA_TAILS, type SemaExpressionName, type SemaShapeName, type SemaTailName } from '../../sema/bloub'
import { useColorMode, type ColorModePreference } from '../../core/theme/colorMode'
import { logInfo, logWarn } from '../../core/log'
import { Slot } from '../../slots/Part'
import { Island, IslandHeader } from '../../ui/island'
import { dipKey, Key } from '../../ui/key'
import { useAccount } from '../../account'
import {
  finishedLessonCount,
  markLeftLibrary,
  officialCourses,
  removeSiteExtension,
  reorderInstalledCourse,
  reorderInstalledCourseTo,
  setSiteExtensionEnabled,
  useSiteCourses,
} from '../../courses'
import { installOfficialCourseById, installStarterCourses, STARTER_COURSE_IDS } from '../../v3/installCourse'
import { PixelSceneCanvas } from '../../v3/pixelCards/PixelSceneCanvas'
import { sceneIdForCourse } from '../../v3/pixelCards/courseSceneMap'
import type { SyntaxHue } from '../../v3/pixelCards/palette'
import { COURSE_LAYOUT_CHOICE_OPEN, COURSE_LAYOUTS, type CourseLayout } from '../../course/courseLayout'
import { COURSE_HUE_LINE_COLORS } from '../../components/courseColors'
import { ModePreview } from '../../v3/ModePreview'
import { SchoolCrest, TeacherAvatar } from '../../v3/TeacherAvatar'
import {
  DEMO_TEACHERS,
  allCourseIdsOfClass,
  findDemoClassByCode,
  getDemoSchool,
  getDemoTeacher,
  pastClassesForSchool,
  type DemoClass,
} from '../../v3/demoData'
import {
  editClassDetails,
  getJoinedSchools,
  getOrderedSchoolClasses,
  joinSchoolAndClasses,
  leaveClass,
  setStudentMode,
  togglePinClass,
  useStudentState,
  type StudentMode,
} from '../../v3/studentStore'
import { AddClassSheet } from '../../school/AddClassSheet'
import { SettingsSema } from '../SettingsSema'
import { buildExtensionItems, repairExtensionRecord, type ExtensionItemView } from '../extensionsData'
import { isAtDefaultSettings, type LogoClickTarget, type SitePrefs } from '../settingsModel'
import './settingsV3.css'

export type SettingsSection = 'general' | 'classes' | 'courses'

export interface SettingsV3Props {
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
}

const MODE_LABEL: Record<StudentMode, string> = { school: 'With My School', solo: 'On My Own' }
const MODE_LINE: Record<StudentMode, string> = {
  school: 'Classes and teachers',
  solo: 'Library at your pace',
}
const COLOR_LABEL: Record<ColorModePreference, string> = { system: 'Match Device', light: 'Light', dark: 'Dark' }
const LOGO_LABEL: Record<LogoClickTarget, string> = { home: 'Home', library: 'Library' }
const TEACHERS = [DEMO_TEACHERS['teacher-a']!, DEMO_TEACHERS['teacher-b']!, DEMO_TEACHERS['teacher-c']!]

function showChoiceEnter(event: KeyboardEvent<HTMLButtonElement>) {
  if (event.key === 'Enter' && !event.repeat) dipKey(event.currentTarget)
}

/**
 * Settings (EXPERIENCE.md section 9, redesigned with PR #480 Island blocks):
 * Quiet thick-tab Islands, zero decorative clutter, glitch-free collapsible 3D rows,
 * miniature Mode previews, and drag-to-reorder Installed lessons.
 */
export function SettingsV3(props: SettingsV3Props) {
  return (
    <section className="sx-s3" data-testid="page-settings" data-section={props.section}>
      {props.section === 'general' ? (
        <GeneralSection {...props} />
      ) : props.section === 'classes' ? (
        <ClassesSection onNavigate={props.onNavigate} onNotice={props.onNotice} showSema={props.prefs.showSema} />
      ) : (
        <CoursesSection {...props} />
      )}
    </section>
  )
}

/* ------------------------------------------------------------ shared parts -- */

/**
 * A raised 3D row that opens a recessed tray cleanly beneath it (no negative-margin overlap).
 */
function OpenRow({
  label,
  line,
  value,
  media,
  open,
  onToggle,
  testId,
  disabled = false,
  children,
}: {
  label: string
  line?: string
  value?: string
  media?: ReactNode
  open: boolean
  onToggle: () => void
  testId: string
  disabled?: boolean
  children?: ReactNode
}) {
  const reduced = useReducedMotion() ?? false
  const panelId = useId()
  return (
    <div className="sx-s3-item" data-open={open ? 'true' : undefined}>
      <button
        type="button"
        className="sx-key-choice sx-s3-row"
        aria-expanded={children ? open : undefined}
        aria-controls={children && open ? panelId : undefined}
        disabled={disabled}
        data-testid={testId}
        onKeyDown={showChoiceEnter}
        onClick={onToggle}
      >
        {media && <span className="sx-s3-row-media" aria-hidden="true">{media}</span>}
        <span className="sx-s3-row-words">
          <span className="sx-s3-row-label">{label}</span>
          {line && <span className="sx-s3-row-line">{line}</span>}
        </span>
        {value !== undefined && (
          <span className="sx-s3-row-value" data-testid={`${testId}-value`}>
            {value}
          </span>
        )}
        {children ? (
          <ChevronDown className="sx-s3-row-go is-down" size={18} strokeWidth={2.2} aria-hidden="true" />
        ) : (
          <ChevronRight className="sx-s3-row-go" size={18} strokeWidth={2.2} aria-hidden="true" />
        )}
      </button>
      <AnimatePresence initial={false}>
        {open && children && (
          <m.div
            key="panel"
            id={panelId}
            className="sx-s3-panel"
            data-testid={`${testId}-panel`}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: reduced ? 0.04 : 0.1 } }}
            transition={{ duration: reduced ? 0.08 : 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Arrow keys move between choices; Enter or Space chooses. */
function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
  if (step === 0) return
  const radios = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'))
  const at = radios.indexOf(document.activeElement as HTMLButtonElement)
  if (at < 0) return
  event.preventDefault()
  radios[(at + step + radios.length) % radios.length]?.focus()
}

function Choices<T extends string>({
  choices,
  value,
  onChoose,
  testId,
  label,
  look = 'tile',
}: {
  label: string
  choices: readonly { value: T; label: string; picture?: ReactNode; icon?: ReactNode }[]
  value: T
  onChoose: (next: T) => void
  testId: string
  look?: 'tile' | 'chip'
}) {
  return (
    <div
      className="sx-s3-choices"
      data-look={look}
      role="radiogroup"
      aria-label={label}
      data-testid={testId}
      onKeyDown={moveFocus}
    >
      {choices.map(choice => {
        const chosen = choice.value === value
        return (
          <button
            key={choice.value}
            type="button"
            role="radio"
            aria-checked={chosen}
            tabIndex={chosen ? 0 : -1}
            className="sx-key-choice sx-s3-choice"
            data-layout={look === 'tile' ? 'tile' : undefined}
            data-testid={`${testId}-${choice.value}`}
            onKeyDown={showChoiceEnter}
            onClick={() => onChoose(choice.value)}
          >
            {choice.picture}
            {look === 'tile' && chosen && (
              <span className="sx-s3-tile-tick" aria-hidden="true">
                <Check size={13} strokeWidth={3} />
              </span>
            )}
            <span className="sx-s3-choice-label">
              {choice.icon}
              {choice.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** Asking first, in place inside the row's tray. */
function InlineConfirm({
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  testId,
}: {
  title: string
  body: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
  testId: string
}) {
  return (
    <div className="sx-s3-confirm" role="group" aria-label={title} data-testid={testId}>
      <h3 className="sx-s3-confirm-title">{title}</h3>
      <p className="sx-s3-line">{body}</p>
      <div className="sx-s3-keys">
        <Key tone="danger" size="small" width="words" data-testid={`${testId}-confirm`} onClick={onConfirm}>
          {confirmLabel}
        </Key>
        <Key tone="quiet" size="small" width="words" data-testid={`${testId}-cancel`} onClick={onCancel}>
          {cancelLabel}
        </Key>
      </div>
    </div>
  )
}

/** Crisp miniature UI artwork for Light, Dark, and Match Device (from PR #480). */
function ColorModeArt({ mode }: { mode: ColorModePreference }) {
  if (mode === 'light') {
    return (
      <svg className="sx-s3-color-art" viewBox="0 0 132 68" aria-hidden="true">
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
      <svg className="sx-s3-color-art" viewBox="0 0 132 68" aria-hidden="true">
        <rect x="1" y="1" width="130" height="66" rx="11" fill="#15171d" stroke="#343a46" strokeWidth="2" />
        <rect x="12" y="12" width="38" height="8" rx="4" fill="#5c8bff" />
        <rect x="12" y="28" width="108" height="10" rx="5" fill="#262a34" />
        <rect x="12" y="44" width="68" height="10" rx="5" fill="#323845" />
        <path d="M113 13a5.5 5.5 0 1 0 3 9.5 4.6 4.6 0 0 1-3-9.5Z" fill="#e8c35b" />
      </svg>
    )
  }
  return (
    <svg className="sx-s3-color-art" viewBox="0 0 132 68" aria-hidden="true">
      <defs>
        <clipPath id="sx-s3-mode-half-right">
          <rect x="66" y="0" width="66" height="68" />
        </clipPath>
      </defs>
      <rect x="1" y="1" width="130" height="66" rx="11" fill="#ffffff" stroke="#d5dae2" strokeWidth="2" />
      <rect x="12" y="12" width="36" height="8" rx="4" fill="#1d55ee" />
      <rect x="12" y="28" width="108" height="10" rx="5" fill="#eaecef" />
      <rect x="12" y="44" width="68" height="10" rx="5" fill="#dfe3e8" />
      <g clipPath="url(#sx-s3-mode-half-right)">
        <rect x="1" y="1" width="130" height="66" rx="11" fill="#15171d" stroke="#343a46" strokeWidth="2" />
        <rect x="12" y="28" width="108" height="10" rx="5" fill="#262a34" />
        <rect x="12" y="44" width="68" height="10" rx="5" fill="#323845" />
        <rect x="80" y="12" width="36" height="8" rx="4" fill="#5c8bff" />
      </g>
      <line x1="66" y1="2" x2="66" y2="66" stroke="#808794" strokeWidth="1.5" strokeOpacity="0.45" />
    </svg>
  )
}

/* ------------------------------------------------------------- general -- */

type GeneralRow = 'color' | 'sound' | 'logo' | 'layout' | 'reset'

function GeneralSection({
  colorMode,
  onChangeColorMode,
  soundOn,
  onChangeSound,
  prefs,
  onPatchPrefs,
  onResetAllSettings,
  onNotice,
  onNavigate,
}: SettingsV3Props) {
  const student = useStudentState()
  const [openRow, setOpenRow] = useState<GeneralRow | null>(null)
  const [savedNote, setSavedNote] = useState('')
  const savedTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current)
    }
  }, [])

  const flashSaved = useCallback((label = 'Saved') => {
    setSavedNote(label)
    if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current)
    savedTimerRef.current = window.setTimeout(() => {
      setSavedNote('')
      savedTimerRef.current = null
    }, 2000)
  }, [])

  const toggle = (row: GeneralRow) => setOpenRow(current => (current === row ? null : row))
  const atDefaults = isAtDefaultSettings({ colorMode, soundOn, prefs })

  const saved = (ok: boolean | void, what: string) => {
    if (ok === false) {
      const message = 'Could not save that change. Check your browser settings and try again.'
      logWarn('settings', 'settings.save_failed', message, { what })
      onNotice?.(message)
      return false
    }
    logInfo('settings', 'settings.changed', `Changed ${what}.`, { what })
    flashSaved()
    return true
  }

  /** A row with one choice: choosing saves it and folds the row back up cleanly. */
  const choose = <T,>(apply: (next: T) => boolean | void, what: string) => (next: T) => {
    if (saved(apply(next), what)) setOpenRow(null)
  }

  const otherMode: StudentMode = student.mode === 'school' ? 'solo' : 'school'
  const pickMode = (next: StudentMode) => {
    if (next === student.mode) return
    setStudentMode(next)
    logInfo('settings', 'settings.mode_changed', `Changed to ${MODE_LABEL[next]}.`, { mode: next })
    flashSaved(MODE_LABEL[next])
  }

  const layoutLabel = COURSE_LAYOUTS.find(l => l.value === prefs.courseLayout)?.label ?? 'Map'
  const activeShapeLabel = SEMA_SHAPES.find(s => s.id === prefs.semaShape)?.label ?? 'Classic'
  const activeTailLabel = SEMA_TAILS.find(t => t.id === prefs.semaTail)?.label ?? 'Classic'
  const activeExpressionLabel = SEMA_EXPRESSIONS.find(e => e.id === prefs.semaExpression)?.label ?? 'Calm'

  return (
    <div className="sx-s3-list" data-testid="settings-general">
      <header className="sx-s3-page-head">
        <div className="sx-s3-page-title-row">
          <h1 className="sx-s3-page-title">General</h1>
          <span
            className={`sx-s3-saved-note${savedNote ? ' is-visible' : ''}`}
            role="status"
            aria-live="polite"
            data-testid="settings-saved-status"
          >
            {savedNote}
          </span>
        </div>
      </header>

      {/* Block 1: Learning Mode */}
      <Island className="sx-s3-island" aria-labelledby="s3-mode-heading" data-testid="settings-mode" data-mode={student.mode}>
        <IslandHeader
          title="Learning Mode"
          titleId="s3-mode-heading"
          action={
            <div className="sx-s3-mode-stepper">
              <span className="sx-s3-mode-current" data-testid="settings-mode-name">
                {MODE_LABEL[student.mode]}
              </span>
              <button
                type="button"
                className="sx-key-tool sx-s3-mode-arrow"
                aria-label={`Change to ${MODE_LABEL[otherMode]}`}
                data-testid="settings-mode-prev"
                onClick={() => pickMode(otherMode)}
              >
                <span><ChevronLeft size={17} strokeWidth={2.3} aria-hidden="true" /></span>
              </button>
              <button
                type="button"
                className="sx-key-tool sx-s3-mode-arrow"
                aria-label={`Change to ${MODE_LABEL[otherMode]}`}
                data-testid="settings-mode-next"
                onClick={() => pickMode(otherMode)}
              >
                <span><ChevronRight size={17} strokeWidth={2.3} aria-hidden="true" /></span>
              </button>
            </div>
          }
        />

        <div className="sx-s3-mode-grid" role="radiogroup" aria-label="Learning Mode">
          {(['school', 'solo'] as const).map(modeKey => {
            const active = student.mode === modeKey
            return (
              <button
                key={modeKey}
                type="button"
                role="radio"
                aria-checked={active}
                className="sx-key-choice sx-s3-mode-card"
                data-layout="tile"
                data-testid={`settings-mode-tile-${modeKey}`}
                onKeyDown={showChoiceEnter}
                onClick={() => pickMode(modeKey)}
              >
                {active && (
                  <span className="sx-s3-tile-tick" aria-hidden="true">
                    <Check size={13} strokeWidth={3} />
                  </span>
                )}
                <ModePreview mode={modeKey} compact={true} />
                <div className="sx-s3-mode-card-copy">
                  <span className="sx-s3-mode-card-title">{MODE_LABEL[modeKey]}</span>
                  <span className="sx-s3-mode-card-line">{MODE_LINE[modeKey]}</span>
                </div>
              </button>
            )
          })}
        </div>
      </Island>

      {/* Block 2: Appearance and Sound */}
      <Island className="sx-s3-island" aria-labelledby="s3-appearance-heading">
        <IslandHeader title="Appearance and Sound" titleId="s3-appearance-heading" />

        <div className="sx-s3-rows">
          <OpenRow
            label="Colour Mode"
            value={COLOR_LABEL[colorMode]}
            open={openRow === 'color'}
            onToggle={() => toggle('color')}
            testId="settings-color-mode"
          >
            <Choices<ColorModePreference>
              label="Colour Mode"
              testId="settings-color-choice"
              value={colorMode}
              onChoose={choose(onChangeColorMode, 'colour mode')}
              choices={[
                { value: 'light', label: 'Light', picture: <ColorModeArt mode="light" /> },
                { value: 'dark', label: 'Dark', picture: <ColorModeArt mode="dark" /> },
                { value: 'system', label: 'Match Device', picture: <ColorModeArt mode="system" /> },
              ]}
            />
          </OpenRow>

          <OpenRow
            label="Sound"
            value={soundOn ? 'On' : 'Off'}
            open={openRow === 'sound'}
            onToggle={() => toggle('sound')}
            testId="settings-sound"
          >
            <Choices<'on' | 'off'>
              label="Sound"
              testId="settings-sound-choice"
              value={soundOn ? 'on' : 'off'}
              onChoose={choose((next: 'on' | 'off') => onChangeSound(next === 'on'), 'sound')}
              choices={[
                { value: 'on', label: 'On', picture: <Volume2 size={26} strokeWidth={2} aria-hidden="true" /> },
                { value: 'off', label: 'Off', picture: <VolumeX size={26} strokeWidth={2} aria-hidden="true" /> },
              ]}
            />
          </OpenRow>
        </div>
      </Island>

      {/* Block 3: Sema Studio */}
      <Island className="sx-s3-island" aria-labelledby="s3-sema-heading" data-testid="settings-sema">
        <IslandHeader
          title="Sema"
          titleId="s3-sema-heading"
          action={
            <Choices<'on' | 'off'>
              label="Show Sema"
              look="chip"
              testId="settings-show-sema"
              value={prefs.showSema ? 'on' : 'off'}
              onChoose={next => saved(onPatchPrefs({ showSema: next === 'on' }), 'show Sema')}
              choices={[
                { value: 'on', label: 'Show' },
                { value: 'off', label: 'Hide' },
              ]}
            />
          }
        />

        {prefs.showSema ? (
          <div className="sx-s3-sema" data-showing="true">
            <div className="sx-s3-sema-col">
              <div className="sx-s3-sema-stage" data-testid="settings-sema-preview">
                <SettingsSema shape={prefs.semaShape} tail={prefs.semaTail} expression={prefs.semaExpression} />
              </div>
              <p className="sx-s3-sema-caption" aria-hidden="true">
                {activeShapeLabel} · {activeTailLabel} · {activeExpressionLabel}
              </p>
            </div>
            <div className="sx-s3-sema-choices">
              <div className="sx-s3-sema-field">
                <h3 className="sx-s3-sub">Shape</h3>
                <Choices<SemaShapeName>
                  label="Shape"
                  look="chip"
                  testId="settings-sema-shape"
                  value={prefs.semaShape}
                  onChoose={next => saved(onPatchPrefs({ semaShape: next }), 'Sema shape')}
                  choices={SEMA_SHAPES.map(s => ({ value: s.id, label: s.label }))}
                />
              </div>
              <div className="sx-s3-sema-field">
                <h3 className="sx-s3-sub">Tail</h3>
                <Choices<SemaTailName>
                  label="Tail"
                  look="chip"
                  testId="settings-sema-tail"
                  value={prefs.semaTail}
                  onChoose={next => saved(onPatchPrefs({ semaTail: next }), 'Sema tail')}
                  choices={SEMA_TAILS.map(t => ({ value: t.id, label: t.label }))}
                />
              </div>
              <div className="sx-s3-sema-field">
                <h3 className="sx-s3-sub">Expression</h3>
                <Choices<SemaExpressionName>
                  label="Expression"
                  look="chip"
                  testId="settings-sema-expression"
                  value={prefs.semaExpression}
                  onChoose={next => saved(onPatchPrefs({ semaExpression: next }), 'Sema expression')}
                  choices={SEMA_EXPRESSIONS.map(e => ({ value: e.id, label: e.label }))}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="sx-s3-sema-off-note" data-testid="settings-sema-preview">
            Sema is hidden
          </div>
        )}
      </Island>

      {/* Block 4: Getting Around */}
      <Island className="sx-s3-island" aria-labelledby="s3-nav-heading">
        <IslandHeader title="Getting Around" titleId="s3-nav-heading" />

        <div className="sx-s3-rows">
          <OpenRow
            label="Where the Syntax Mark Goes"
            value={LOGO_LABEL[prefs.logoClickTarget]}
            open={openRow === 'logo'}
            onToggle={() => toggle('logo')}
            testId="settings-logo-target"
          >
            <Choices<LogoClickTarget>
              label="Where the Syntax Mark Goes"
              look="chip"
              testId="settings-logo-choice"
              value={prefs.logoClickTarget}
              onChoose={choose((next: LogoClickTarget) => onPatchPrefs({ logoClickTarget: next }), 'where the Syntax mark goes')}
              choices={[
                { value: 'home', label: 'Home', icon: <Home size={15} strokeWidth={2.1} aria-hidden="true" /> },
                { value: 'library', label: 'Library', icon: <BookOpen size={15} strokeWidth={2.1} aria-hidden="true" /> },
              ]}
            />
          </OpenRow>

          {COURSE_LAYOUT_CHOICE_OPEN && (
            <OpenRow
              label="Course Layout"
              value={layoutLabel}
              open={openRow === 'layout'}
              onToggle={() => toggle('layout')}
              testId="settings-course-layout"
            >
              <Choices<CourseLayout>
                label="Course Layout"
                look="chip"
                testId="settings-layout-choice"
                value={prefs.courseLayout}
                onChoose={choose((next: CourseLayout) => onPatchPrefs({ courseLayout: next }), 'course layout')}
                choices={COURSE_LAYOUTS.map(l => ({ value: l.value, label: l.label }))}
              />
            </OpenRow>
          )}

          <OpenRow
            label="Show the Welcome Again"
            open={false}
            onToggle={() => onNavigate('/welcome')}
            testId="settings-show-welcome"
          />
        </div>
      </Island>

      <Slot id="settings.end@1" model={{}} className="sx-s3-slot" />

      {/* Block 5: Reset (always last) */}
      <Island className="sx-s3-island is-quiet" aria-label="Reset">
        <OpenRow
          label="Reset All Settings"
          value={atDefaults ? 'Already the Defaults' : undefined}
          open={openRow === 'reset'}
          onToggle={() => toggle('reset')}
          disabled={atDefaults}
          testId="settings-reset-all"
        >
          <InlineConfirm
            title="Reset All Settings?"
            body="Your lessons and progress stay. Only these settings return to defaults."
            confirmLabel="Reset All Settings"
            cancelLabel="Keep My Settings"
            testId="settings-reset-dialog"
            onCancel={() => setOpenRow(null)}
            onConfirm={() => {
              setOpenRow(null)
              if (saved(onResetAllSettings(), 'every setting back to the start')) onNotice?.('Settings reset')
            }}
          />
        </OpenRow>
      </Island>
    </div>
  )
}

/* ------------------------------------------------------------- classes -- */

function ClassesSection({
  onNavigate,
  onNotice,
  showSema,
}: {
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  showSema: boolean
}) {
  const student = useStudentState()
  const schools = getJoinedSchools(student)
  const [openId, setOpenId] = useState<string | null>(null)
  const [leavingId, setLeavingId] = useState<string | null>(null)
  const [addingState, setAddingState] = useState<{ open: boolean; mode: 'code' | 'school'; schoolId: string | null; code: string }>({
    open: false,
    mode: 'code',
    schoolId: null,
    code: '',
  })
  const [quickCode, setQuickCode] = useState('')
  const past = schools.flatMap(s => pastClassesForSchool(s.id))

  const quickMatch = useMemo(() => findDemoClassByCode(quickCode), [quickCode])
  const quickMatchSchool = quickMatch ? getDemoSchool(quickMatch.schoolId) : null
  const quickMiss = quickCode.replace(/[^a-z0-9]/gi, '').length >= 4 && !quickMatch

  const toggle = (id: string) => {
    setLeavingId(null)
    setOpenId(current => (current === id ? null : id))
  }

  const openAddSheet = (mode: 'code' | 'school', schoolId: string | null = schools[0]?.id ?? null, code = '') => {
    setAddingState({ open: true, mode, schoolId, code })
  }

  const classPanel = (cls: DemoClass) => {
    const override = student.classOverrides[cls.id]
    const teacherId = override?.teacherId ?? cls.teacherId
    const grade = override?.grade ?? cls.grade
    const school = schools.find(s => s.id === cls.schoolId)
    const pinned = student.pinnedClassIds.includes(cls.id)
    const change = (patch: { teacherId?: string; grade?: string }) => {
      editClassDetails(cls.id, { teacherId: patch.teacherId ?? teacherId, grade: patch.grade ?? grade })
      logInfo('settings', 'settings.class_changed', `Changed ${cls.name}.`, { classId: cls.id, ...patch })
    }
    if (leavingId === cls.id) {
      return (
        <InlineConfirm
          title={`Leave ${cls.name}?`}
          body="It leaves your school tab. Your lesson progress stays."
          confirmLabel="Leave the Class"
          cancelLabel="Stay"
          testId="settings-leave-dialog"
          onCancel={() => setLeavingId(null)}
          onConfirm={() => {
            leaveClass(cls.id)
            logInfo('settings', 'settings.class_left', `Left ${cls.name}.`, { classId: cls.id })
            onNotice?.(`Left ${cls.name}`)
            setLeavingId(null)
            setOpenId(null)
          }}
        />
      )
    }
    return (
      <div className="sx-s3-class-panel">
        <div className="sx-s3-class-panel-meta">
          <span className="sx-s3-code-pill">{cls.joinCode}</span>
          <span className="sx-s3-standing-pill">
            {cls.standing === 'official' ? (
              <>
                <Check size={12} strokeWidth={3} aria-hidden="true" />
                Official Class
              </>
            ) : (
              <>
                <Users size={12} strokeWidth={2.4} aria-hidden="true" />
                Community Class
              </>
            )}
          </span>
        </div>

        <h3 className="sx-s3-sub">Teacher</h3>
        <Choices<string>
          label="Teacher"
          testId="settings-class-teacher"
          value={teacherId}
          onChoose={next => change({ teacherId: next })}
          choices={TEACHERS.map(t => ({ value: t.id, label: t.name, picture: <TeacherAvatar avatar={t.avatar} name={t.name} size={40} /> }))}
        />

        <h3 className="sx-s3-sub">Grade</h3>
        <Choices<string>
          label="Grade"
          look="chip"
          testId="settings-class-grade"
          value={grade}
          onChoose={next => change({ grade: next })}
          choices={(school?.grades ?? []).map(g => ({ value: g, label: g }))}
        />

        <div className="sx-s3-keys">
          <Key
            size="small"
            width="words"
            data-testid="settings-class-open"
            onClick={() => onNavigate(`/school/${encodeURIComponent(cls.schoolId)}/class/${encodeURIComponent(cls.id)}`)}
          >
            Open Class
          </Key>
          <Key
            size="small"
            width="words"
            tone="quiet"
            data-testid="settings-class-pin"
            onClick={() => {
              const wasPinned = pinned
              togglePinClass(cls.id)
              logInfo('settings', 'settings.class_pinned', 'Changed a class pin.', { classId: cls.id })
              onNotice?.(wasPinned ? `Unpinned ${cls.name}` : `Pinned ${cls.name} to the front`)
            }}
          >
            <Pin size={15} aria-hidden="true" />
            {pinned ? 'Unpin' : 'Pin to Top'}
          </Key>
          <Key size="small" width="words" tone="danger" data-testid="settings-class-leave" onClick={() => setLeavingId(cls.id)}>
            Leave Class
          </Key>
        </div>
      </div>
    )
  }

  return (
    <div className="sx-s3-list" data-testid="settings-classes">
      <header className="sx-s3-page-head is-split">
        <h1 className="sx-s3-page-title">Classes</h1>
        <Key
          size="small"
          width="words"
          data-testid="settings-add-class"
          onClick={() => openAddSheet('code')}
        >
          <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
          Add a Class
        </Key>
      </header>

      {/* Block 1: Join by Class Code */}
      <Island className="sx-s3-island" aria-labelledby="s3-code-heading">
        <IslandHeader
          title="Join With a Class Code"
          titleId="s3-code-heading"
          action={
            <Key
              size="small"
              width="words"
              tone="quiet"
              data-testid="settings-browse-school"
              onClick={() => openAddSheet('school')}
            >
              <School size={15} strokeWidth={2.2} aria-hidden="true" />
              Browse Schools
            </Key>
          }
        />

        <div className="sx-s3-code-join-row">
          <label className="sx-s3-code-field">
            <Hash size={17} strokeWidth={2.3} className="sx-s3-code-hash" aria-hidden="true" />
            <input
              type="text"
              className="sx-s3-code-input"
              placeholder="Class Code (e.g. LAB-204)"
              aria-label="Join by Class Code"
              data-testid="settings-quick-code-input"
              value={quickCode}
              onChange={e => setQuickCode(e.target.value)}
            />
          </label>
        </div>

        {quickMatch && quickMatchSchool && (() => {
          const teacher = getDemoTeacher(quickMatch.teacherId)
          const already = student.joinedClassIds.includes(quickMatch.id)
          const pair = COURSE_HUE_LINE_COLORS[quickMatch.colour]
          const lessonSets = allCourseIdsOfClass(quickMatch).length
          return (
            <div
              className="sx-s3-quick-preview"
              data-testid="settings-quick-code-preview"
              style={{
                ['--cls-light' as string]: pair.light,
                ['--cls-dark' as string]: pair.dark,
              }}
            >
              <span className="sx-s3-quick-swatch" aria-hidden="true" />
              <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={40} />
              <div className="sx-s3-quick-copy">
                <span className="sx-s3-quick-name">{quickMatch.name}</span>
                <span className="sx-s3-quick-meta">
                  {teacher.name} · {quickMatchSchool.name} · {lessonSets} {lessonSets === 1 ? 'Lesson Set' : 'Lesson Sets'}
                </span>
              </div>
              <Key
                size="small"
                width="words"
                waiting={already}
                disabled={already}
                data-testid="settings-quick-code-join"
                onClick={() => {
                  joinSchoolAndClasses(quickMatchSchool.id, quickMatch.grade, [quickMatch.id])
                  logInfo('settings', 'settings.class_joined_code', `Joined ${quickMatch.name} by code.`, {
                    classId: quickMatch.id,
                    code: quickMatch.joinCode,
                  })
                  onNotice?.(`Joined ${quickMatch.name}`)
                  setQuickCode('')
                }}
              >
                {already ? 'Joined' : 'Join Class'}
              </Key>
            </div>
          )
        })()}

        {quickMiss && (
          <p className="sx-s3-line" data-testid="settings-quick-code-miss">
            No class matches &ldquo;{quickCode.trim()}&rdquo;. Check with your teacher or press Browse Schools.
          </p>
        )}
      </Island>

      {/* Block 2+: One Island per joined school */}
      {schools.length === 0 ? (
        <Island className="sx-s3-island" aria-label="Your Schools">
          <IslandHeader title="Your Schools" />
          <div className="sx-s3-empty">
            <p className="sx-s3-line">Enter a class code above or browse schools to get started.</p>
            <Key size="small" width="words" onClick={() => openAddSheet('school', null)}>
              <School size={16} strokeWidth={2.2} aria-hidden="true" />
              Find Your School
            </Key>
          </div>
        </Island>
      ) : (
        schools.map(school => {
          const activeClasses = getOrderedSchoolClasses(student, school.id)
          const schoolGrade = student.gradesBySchool[school.id]
          return (
            <Island
              key={school.id}
              className="sx-s3-island"
              aria-label={school.name}
              data-testid={`settings-school-${school.id}`}
            >
              <IslandHeader
                title={
                  <span className="sx-s3-school-title">
                    <SchoolCrest school={school} size={30} />
                    <span>{school.name}</span>
                  </span>
                }
                subtitle={schoolGrade ? `${school.town} · ${schoolGrade}` : school.town}
                action={
                  <Key
                    size="small"
                    width="words"
                    tone="quiet"
                    onClick={() => openAddSheet('school', school.id)}
                  >
                    <Plus size={15} strokeWidth={2.4} aria-hidden="true" />
                    Add
                  </Key>
                }
              />

              {activeClasses.length === 0 ? (
                <div className="sx-s3-empty">
                  <p className="sx-s3-line">No classes in {school.name} yet.</p>
                  <Key size="small" width="words" tone="quiet" onClick={() => openAddSheet('school', school.id)}>
                    Pick Classes
                  </Key>
                </div>
              ) : (
                <div className="sx-s3-rows">
                  {activeClasses.map(cls => {
                    const override = student.classOverrides[cls.id]
                    const teacher = getDemoTeacher(override?.teacherId ?? cls.teacherId)
                    const gradeLabel = override?.grade ?? cls.grade
                    const pinned = student.pinnedClassIds.includes(cls.id)
                    const pair = COURSE_HUE_LINE_COLORS[cls.colour]
                    return (
                      <OpenRow
                        key={cls.id}
                        label={cls.name}
                        line={`${teacher.name} · ${gradeLabel}`}
                        value={pinned ? 'Pinned' : undefined}
                        media={
                          <span className="sx-s3-class-icon" style={{ ['--cls-light' as string]: pair.light, ['--cls-dark' as string]: pair.dark }}>
                            <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={30} />
                          </span>
                        }
                        open={openId === cls.id}
                        onToggle={() => toggle(cls.id)}
                        testId={`settings-class-${cls.id}`}
                      >
                        {classPanel(cls)}
                      </OpenRow>
                    )
                  })}
                </div>
              )}
            </Island>
          )
        })
      )}

      {/* Past Classes: single quiet row without a duplicate section heading */}
      <Island className="sx-s3-island is-quiet" aria-label="Past Classes">
        <OpenRow
          label="Past Classes"
          value={past.length === 0 ? 'None' : `${past.length}`}
          open={openId === 'past'}
          onToggle={() => toggle('past')}
          testId="settings-past-classes"
        >
          {past.length === 0 ? (
            <p className="sx-s3-line">When a school year ends, its classes move here.</p>
          ) : (
            <div className="sx-s3-past">
              {past.map(cls => {
                const teacher = getDemoTeacher(cls.teacherId)
                return (
                  <button
                    key={cls.id}
                    type="button"
                    className="sx-key-choice sx-s3-past-row"
                    data-testid={`settings-past-${cls.id}`}
                    onClick={() => onNavigate(`/school/${encodeURIComponent(cls.schoolId)}/class/${encodeURIComponent(cls.id)}`)}
                  >
                    <span className="sx-s3-past-left">
                      <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={30} />
                      <span className="sx-s3-row-words">
                        <span className="sx-s3-row-label">{cls.name}</span>
                        <span className="sx-s3-row-line">{teacher.name} · {cls.grade}</span>
                      </span>
                    </span>
                    <span className="sx-s3-row-value">{cls.noLongerUsed ? 'No Longer Used' : cls.pastTerm ?? 'Last Year'}</span>
                  </button>
                )
              })}
            </div>
          )}
        </OpenRow>
      </Island>

      <AddClassSheet
        open={addingState.open}
        initialSchoolId={addingState.schoolId}
        initialMode={addingState.mode}
        initialCode={addingState.code}
        showSema={showSema}
        onClose={() => setAddingState(prev => ({ ...prev, open: false }))}
        onAdded={(_schoolId, count) => {
          if (count > 0) onNotice?.(count === 1 ? 'Added 1 class' : `Added ${count} classes`)
        }}
      />
    </div>
  )
}

/* ------------------------------------------------------------- installed -- */

interface InstalledRowView {
  id: string
  name: string
  kind: 'course' | 'tool'
  kindLabel: string
  subject: string | null
  hue: SyntaxHue
  doneCount: number
  totalCount: number
  authorLabel: string
  enabled: boolean
  brokenReason: string | null
  item: ExtensionItemView | null
}

function CoursesSection({ onNavigate, onNotice, addSheet, addOpen, onAddOpen, samples }: SettingsV3Props) {
  const { resolved } = useColorMode()
  const { courses: libraryCourses, extensions } = useSiteCourses({ samples })
  const account = useAccount()
  const [openId, setOpenId] = useState<string | null>(null)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [repaired, setRepaired] = useState<Set<string>>(() => new Set())
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)

  const itemsById = useMemo(() => {
    const broken: Record<string, string> = {}
    const items = buildExtensionItems(extensions, broken).map(item => (repaired.has(item.id) ? { ...item, brokenReason: null } : item))
    return new Map(items.map(item => [item.id, item]))
  }, [extensions, repaired])

  const installedLessons: InstalledRowView[] = libraryCourses.map(course => {
    const item = itemsById.get(course.id) ?? null
    return {
      id: course.id,
      name: course.name,
      kind: 'course',
      kindLabel: 'Lesson',
      subject: course.subject,
      hue: (course.cover.hue as SyntaxHue) ?? 'blue',
      doneCount: finishedLessonCount(course),
      totalCount: course.lessons.length,
      authorLabel: item?.authorLabel ?? `by ${course.author}`,
      enabled: item ? item.record.enabled : course.enabled,
      brokenReason: item?.brokenReason ?? null,
      item,
    }
  })

  const installedIds = useMemo(() => installedLessons.map(item => item.id), [installedLessons])
  const installedSet = useMemo(() => new Set(installedIds), [installedIds])

  const starterCatalog = useMemo(
    () =>
      STARTER_COURSE_IDS.map(id => officialCourses().find(c => c.id === id)).filter(
        (c): c is NonNullable<typeof c> => c !== undefined,
      ),
    [],
  )
  const missingStarters = useMemo(
    () => starterCatalog.filter(c => !installedSet.has(c.id)),
    [starterCatalog, installedSet],
  )

  const tools: InstalledRowView[] = [...itemsById.values()]
    .filter(item => item.kind === 'tool')
    .map(item => ({
      id: item.id,
      name: item.name,
      kind: 'tool',
      kindLabel: item.kindLabel,
      subject: null,
      hue: 'neutral',
      doneCount: 0,
      totalCount: 0,
      authorLabel: item.authorLabel,
      enabled: item.record.enabled,
      brokenReason: item.brokenReason,
      item,
    }))

  const toggleRow = (id: string) => {
    setRemovingId(null)
    if (addOpen) onAddOpen(false)
    setOpenId(current => (current === id ? null : id))
  }

  const valueOf = (row: InstalledRowView) => (row.brokenReason ? 'Needs Repair' : row.enabled ? 'On' : 'Off')

  const toggleOn = (row: InstalledRowView) => {
    const next = !row.enabled
    setSiteExtensionEnabled(row.id, next)
    logInfo('extensions', next ? 'extensions.turned_on' : 'extensions.turned_off', `${row.name} turned ${next ? 'on' : 'off'}.`, { kind: row.kind }, { id: row.id })
    onNotice?.(next ? `${row.name} is on` : `${row.name} is off`)
  }

  const remove = (row: InstalledRowView) => {
    setRemovingId(null)
    setOpenId(null)
    if (row.kind === 'course') markLeftLibrary(row.id)
    const removed = removeSiteExtension(row.id) || row.kind === 'course'
    if (removed) {
      logInfo('extensions', 'extensions.removed', `Removed ${row.name}.`, { kind: row.kind }, { id: row.id })
      onNotice?.(`${row.name} removed`)
    }
  }

  const moveLesson = (id: string, delta: -1 | 1) => {
    reorderInstalledCourse(installedIds, id, delta)
    logInfo('extensions', 'extensions.reordered', 'Reordered installed lessons.', { id, delta })
  }

  const dropLessonOn = (fromId: string, toId: string) => {
    if (!fromId || fromId === toId) return
    reorderInstalledCourseTo(installedIds, fromId, toId)
    logInfo('extensions', 'extensions.reordered', 'Reordered installed lessons.', { fromId, toId })
  }

  const getStarters = () => {
    const added = installStarterCourses()
    onNotice?.(added === 0 ? 'You already have the starter lessons' : added === 1 ? 'Added 1 starter lesson set' : `Added ${added} starter lesson sets`)
  }

  const panel = (row: InstalledRowView, idx: number, total: number) => {
    if (removingId === row.id) {
      return (
        <InlineConfirm
          title={`Remove ${row.name}?`}
          body={
            row.kind === 'course'
              ? account
                ? 'This takes these lessons out of Installed. Your progress stays saved. You can add them again later.'
                : 'Removing keeps your progress. You can add these lessons again later.'
              : 'Removing takes this tool off this device. You can add it again later.'
          }
          confirmLabel="Remove"
          cancelLabel="Keep It"
          testId="extensions-remove-dialog"
          onCancel={() => setRemovingId(null)}
          onConfirm={() => remove(row)}
        />
      )
    }
    const item = row.item
    return (
      <div className="sx-s3-course-panel">
        {row.brokenReason && <p className="sx-s3-line">{row.brokenReason}</p>}
        <div className="sx-s3-keys">
          {row.kind === 'course' && (
            <Key size="small" width="words" data-testid={`extension-course-open-${row.id}`} onClick={() => onNavigate(`/course/${encodeURIComponent(row.id)}`)}>
              Open Lessons
            </Key>
          )}
          {row.kind === 'course' && total > 1 && (
            <>
              <Key
                size="small"
                width="words"
                tone="quiet"
                disabled={idx === 0}
                data-testid={`installed-move-up-${row.id}`}
                onClick={() => moveLesson(row.id, -1)}
              >
                <ArrowUp size={15} strokeWidth={2.3} aria-hidden="true" />
                Move Up
              </Key>
              <Key
                size="small"
                width="words"
                tone="quiet"
                disabled={idx === total - 1}
                data-testid={`installed-move-down-${row.id}`}
                onClick={() => moveLesson(row.id, 1)}
              >
                <ArrowDown size={15} strokeWidth={2.3} aria-hidden="true" />
                Move Down
              </Key>
            </>
          )}
          {item && row.brokenReason ? (
            <Key
              size="small"
              width="words"
              data-testid={`extension-repair-${row.id}`}
              onClick={() => {
                repairExtensionRecord(item)
                setRepaired(prev => new Set(prev).add(row.id))
                logInfo('extensions', 'extensions.repaired', `Repaired ${row.name}.`, { kind: row.kind }, { id: row.id })
                onNotice?.(`${row.name} repaired`)
              }}
            >
              Repair
            </Key>
          ) : item ? (
            <Key size="small" width="words" tone="quiet" role="switch" aria-checked={row.enabled} data-testid={`extension-toggle-${row.id}`} onClick={() => toggleOn(row)}>
              {row.enabled ? 'Turn Off' : 'Turn On'}
            </Key>
          ) : null}
          <Key size="small" width="words" tone="danger" data-testid={`extension-remove-${row.id}`} onClick={() => setRemovingId(row.id)}>
            Remove
          </Key>
        </div>
      </div>
    )
  }

  const renderLessonRow = (row: InstalledRowView, idx: number, total: number) => {
    const canDrag = row.kind === 'course' && total > 1
    const lineText = row.brokenReason
      ? 'Needs repair'
      : row.kind === 'course'
        ? `${row.doneCount} of ${row.totalCount} done`
        : row.authorLabel

    const media =
      row.kind === 'course' ? (
        <span className="sx-s3-lesson-thumb">
          <PixelSceneCanvas
            scene={sceneIdForCourse(row.id)}
            hue={row.hue}
            dark={resolved === 'dark'}
            staticOnly={true}
            className="sx-s3-lesson-canvas"
          />
        </span>
      ) : (
        <span className="sx-s3-tool-icon">
          <Wrench size={18} strokeWidth={2} />
        </span>
      )

    const onDragStart = (event: DragEvent<HTMLDivElement>) => {
      if (!canDrag) return
      setDraggingId(row.id)
      event.dataTransfer?.setData('text/plain', row.id)
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
    }

    const onDragOver = (event: DragEvent<HTMLDivElement>) => {
      if (!canDrag) return
      event.preventDefault()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
      if (dropTargetId !== row.id) setDropTargetId(row.id)
    }

    const onDrop = (event: DragEvent<HTMLDivElement>) => {
      if (!canDrag) return
      event.preventDefault()
      const fromId = draggingId ?? event.dataTransfer?.getData('text/plain') ?? ''
      setDraggingId(null)
      setDropTargetId(null)
      if (fromId && fromId !== row.id) dropLessonOn(fromId, row.id)
    }

    const onDragEnd = () => {
      setDraggingId(null)
      setDropTargetId(null)
    }

    return (
      <div
        key={row.id}
        className="sx-s3-ext"
        data-testid={`extension-row-${row.id}`}
        data-enabled={row.enabled || undefined}
        data-dragging={draggingId === row.id ? 'true' : undefined}
        data-drop-target={dropTargetId === row.id && draggingId !== row.id ? 'true' : undefined}
        draggable={canDrag}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragLeave={() => {
          if (dropTargetId === row.id) setDropTargetId(null)
        }}
        onDrop={onDrop}
        onDragEnd={onDragEnd}
      >
        <div className="sx-s3-ext-bar">
          {canDrag && (
            <span
              className="sx-s3-drag-handle"
              aria-hidden="true"
              title="Drag to reorder"
              data-testid={`installed-drag-${row.id}`}
            >
              <GripVertical size={17} strokeWidth={2.2} />
            </span>
          )}
          <div className="sx-s3-ext-main">
            <OpenRow
              label={row.name}
              line={lineText}
              value={row.item ? valueOf(row) : undefined}
              media={media}
              open={openId === row.id}
              onToggle={() => toggleRow(row.id)}
              testId={`extension-open-${row.id}`}
            >
              {panel(row, idx, total)}
            </OpenRow>
          </div>
        </div>
        {!row.enabled && <span className="sx-sr-only" data-testid={`extension-off-label-${row.id}`}>Off</span>}
        {row.item && <Slot id="extensions.row.actions@1" model={{ record: row.item.record, isBroken: Boolean(row.brokenReason) }} className="sx-s3-slot" />}
      </div>
    )
  }

  return (
    <div className="sx-s3-list" data-testid="settings-courses">
      <header className="sx-s3-page-head">
        <h1 className="sx-s3-page-title">Installed</h1>
      </header>

      {/* Block 1: Add Lessons (single clean expandable row, no duplicate heading) */}
      <Island className="sx-s3-island is-quiet" aria-label="Add Lessons">
        <OpenRow
          label="Add Lessons"
          open={addOpen}
          onToggle={() => {
            setOpenId(null)
            onAddOpen(!addOpen)
          }}
          testId="settings-add-course"
        >
          <div className="sx-s3-add">{addSheet}</div>
        </OpenRow>
      </Island>

      {/* Block 2: Installed list (drag handle to reorder, keyboard Move Up/Down inside row menu) */}
      <Island className="sx-s3-island" aria-labelledby="s3-installed-heading">
        <IslandHeader
          title="On This Device"
          titleId="s3-installed-heading"
          subtitle={installedLessons.length > 1 ? 'Drag to reorder' : undefined}
        />

        {installedLessons.length === 0 ? (
          <div className="sx-s3-empty" data-testid="extensions-state-empty">
            <p className="sx-s3-line">No lessons installed yet.</p>
            <Key size="small" width="words" data-testid="settings-get-starters" onClick={getStarters}>
              <Plus size={15} strokeWidth={2.4} aria-hidden="true" />
              Get Starter Lessons
            </Key>
          </div>
        ) : (
          <div className="sx-s3-rows" data-testid="page-extensions">
            {installedLessons.map((row, idx) => renderLessonRow(row, idx, installedLessons.length))}
          </div>
        )}
      </Island>

      {/* Block 3: Starter Lessons (shown whenever any starter set is not yet installed) */}
      {missingStarters.length > 0 && (
        <Island className="sx-s3-island" aria-labelledby="s3-starters-heading" data-testid="settings-starters-island">
          <IslandHeader
            title="Starter Lessons"
            titleId="s3-starters-heading"
            action={
              installedLessons.length > 0 ? (
                <Key size="small" width="words" tone="quiet" data-testid="settings-get-starters" onClick={getStarters}>
                  <Plus size={15} strokeWidth={2.4} aria-hidden="true" />
                  Add All
                </Key>
              ) : undefined
            }
          />
          <div className="sx-s3-starter-grid">
            {starterCatalog.map(course => {
              const hasIt = installedSet.has(course.id)
              return (
                <div key={course.id} className="sx-s3-starter-card" data-testid={`settings-starter-card-${course.id}`}>
                  <span className="sx-s3-starter-art" aria-hidden="true">
                    <PixelSceneCanvas
                      scene={sceneIdForCourse(course.id)}
                      hue={course.cover.hue as SyntaxHue}
                      dark={resolved === 'dark'}
                      staticOnly={true}
                      className="sx-s3-lesson-canvas"
                    />
                  </span>
                  <div className="sx-s3-starter-copy">
                    <span className="sx-s3-starter-name">{course.name}</span>
                    <span className="sx-s3-starter-meta">
                      {course.subject} · {course.lessons.length} Lessons
                    </span>
                  </div>
                  <Key
                    size="small"
                    width="full"
                    tone={hasIt ? 'quiet' : 'ink'}
                    disabled={hasIt}
                    data-testid={`settings-starter-add-${course.id}`}
                    onClick={() => {
                      if (installOfficialCourseById(course.id)) {
                        onNotice?.(`Added ${course.name}`)
                      }
                    }}
                  >
                    {hasIt ? 'Installed' : 'Install'}
                  </Key>
                </div>
              )
            })}
          </div>
        </Island>
      )}

      {/* Block 4: Tools (when installed) */}
      {tools.length > 0 && (
        <Island className="sx-s3-island" aria-labelledby="s3-tools-heading">
          <IslandHeader title="Tools" titleId="s3-tools-heading" />
          <div className="sx-s3-rows">{tools.map((row, idx) => renderLessonRow(row, idx, tools.length))}</div>
        </Island>
      )}
    </div>
  )
}
