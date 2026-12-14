import { useId, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import {
  BookPlus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FolderClock,
  Monitor,
  Moon,
  MousePointerClick,
  Pin,
  RotateCcw,
  School,
  Sun,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react'
import { SEMA_EXPRESSIONS, SEMA_SHAPES, SEMA_TAILS, type SemaExpressionName, type SemaShapeName, type SemaTailName } from '../../sema/bloub'
import type { ColorModePreference } from '../../core/theme/colorMode'
import { logInfo, logWarn } from '../../core/log'
import { Slot } from '../../slots/Part'
import { Key } from '../../ui/key'
import { useAccount } from '../../account'
import { removeSiteExtension, setSiteExtensionEnabled, useSiteCourses } from '../../courses'
import { COURSE_LAYOUT_CHOICE_OPEN, COURSE_LAYOUTS, type CourseLayout } from '../../course/courseLayout'
import { COURSE_HUE_LINE_COLORS } from '../../components/courseColors'
import { ModePreview } from '../../v3/ModePreview'
import { SchoolCrest, TeacherAvatar } from '../../v3/TeacherAvatar'
import { DEMO_TEACHERS, getDemoTeacher, pastClassesForSchool, type DemoClass } from '../../v3/demoData'
import {
  editClassDetails,
  getJoinedSchools,
  getOrderedSchoolClasses,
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
  /** What Add a Course shows when it opens (the Add screen), and whether it is open. */
  addSheet: ReactNode
  addOpen: boolean
  onAddOpen: (open: boolean) => void
}

const MODE_LABEL: Record<StudentMode, string> = { school: 'With My School', solo: 'On My Own' }
const MODE_LINE: Record<StudentMode, string> = {
  school: 'Your school has its own tab, with your classes.',
  solo: 'Home and your Library.',
}
const COLOR_LABEL: Record<ColorModePreference, string> = { system: 'Match Device', light: 'Light', dark: 'Dark' }
const LOGO_LABEL: Record<LogoClickTarget, string> = { home: 'Home', library: 'Library' }
const TEACHERS = [DEMO_TEACHERS['teacher-a']!, DEMO_TEACHERS['teacher-b']!, DEMO_TEACHERS['teacher-c']!]

/**
 * Settings (EXPERIENCE.md section 9, and the owner's 12-13 correction): plain sections of 3D
 * rows. A row opens in place, below itself, with its choices at full size; one row is open at a
 * time. Sema is always open, large, beside its choices.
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

/* ------------------------------------------------------------ the parts -- */

function Group({ title, children, testId }: { title: string; children: ReactNode; testId?: string }) {
  return (
    <section className="sx-s3-group" aria-label={title} data-testid={testId}>
      <h2 className="sx-s3-group-title">{title}</h2>
      {children}
    </section>
  )
}

/** A 3D row that opens in place, below itself. A row with no panel is a plain way somewhere. */
function OpenRow({
  label,
  line,
  value,
  icon,
  open,
  onToggle,
  testId,
  disabled = false,
  children,
}: {
  label: string
  line?: string
  value?: string
  icon?: ReactNode
  open: boolean
  onToggle: () => void
  testId: string
  disabled?: boolean
  children?: ReactNode
}) {
  const reduced = useReducedMotion() ?? false
  const panelId = useId()
  return (
    <div className="sx-s3-item" data-open={open || undefined}>
      <button
        type="button"
        className="sx-key-choice sx-s3-row"
        aria-expanded={children ? open : undefined}
        aria-controls={children && open ? panelId : undefined}
        disabled={disabled}
        data-testid={testId}
        onClick={onToggle}
      >
        {icon && <span className="sx-s3-row-icon" aria-hidden="true">{icon}</span>}
        <span className="sx-s3-row-words">
          <span className="sx-s3-row-label">{label}</span>
          {line && <span className="sx-s3-row-line">{line}</span>}
        </span>
        {value !== undefined && <span className="sx-s3-row-value" data-testid={`${testId}-value`}>{value}</span>}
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
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ duration: reduced ? 0.12 : 0.22, ease: [0.22, 1, 0.36, 1] }}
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
  choices: readonly { value: T; label: string; picture?: ReactNode }[]
  value: T
  onChoose: (next: T) => void
  testId: string
  /** tile: big pictures side by side; chip: many short words that wrap. */
  look?: 'tile' | 'chip'
}) {
  return (
    <div className="sx-s3-choices" data-look={look} role="radiogroup" aria-label={label} data-testid={testId} onKeyDown={moveFocus}>
      {choices.map(choice => (
        <button
          key={choice.value}
          type="button"
          role="radio"
          aria-checked={choice.value === value}
          tabIndex={choice.value === value ? 0 : -1}
          className="sx-key-choice sx-s3-choice"
          data-layout={look === 'tile' ? 'tile' : undefined}
          data-testid={`${testId}-${choice.value}`}
          onClick={() => onChoose(choice.value)}
        >
          {choice.picture}
          <span>{choice.label}</span>
        </button>
      ))}
    </div>
  )
}

/** Asking first, in place: no pop-up over the page. */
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
        <Key tone="danger" width="words" data-testid={`${testId}-confirm`} onClick={onConfirm}>
          {confirmLabel}
        </Key>
        <Key tone="quiet" width="words" data-testid={`${testId}-cancel`} onClick={onCancel}>
          {cancelLabel}
        </Key>
      </div>
    </div>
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
    return true
  }

  /** A row with one choice: choosing saves it and folds the row back up. */
  const choose = <T,>(apply: (next: T) => boolean | void, what: string) => (next: T) => {
    if (saved(apply(next), what)) setOpenRow(null)
  }

  const otherMode: StudentMode = student.mode === 'school' ? 'solo' : 'school'
  const stepMode = () => {
    setStudentMode(otherMode)
    logInfo('settings', 'settings.mode_changed', `Changed to ${MODE_LABEL[otherMode]}.`, { mode: otherMode })
  }

  const layoutLabel = COURSE_LAYOUTS.find(l => l.value === prefs.courseLayout)?.label ?? 'Map'

  return (
    <div className="sx-s3-list" data-testid="settings-general">
      <div className="sx-s3-mode" data-testid="settings-mode" data-mode={student.mode}>
        <button type="button" className="sx-key-tool sx-s3-mode-arrow" aria-label={`Change to ${MODE_LABEL[otherMode]}`} data-testid="settings-mode-prev" onClick={stepMode}>
          <span><ChevronLeft size={22} strokeWidth={2.4} aria-hidden="true" /></span>
        </button>
        <div className="sx-s3-mode-face" key={student.mode}>
          <div className="sx-s3-mode-preview">
            <ModePreview mode={student.mode} compact={true} />
          </div>
          <div className="sx-s3-mode-words">
            <span className="sx-s3-mode-kicker">Mode</span>
            <span className="sx-s3-mode-name" data-testid="settings-mode-name">{MODE_LABEL[student.mode]}</span>
            <span className="sx-s3-mode-line">{MODE_LINE[student.mode]}</span>
          </div>
        </div>
        <button type="button" className="sx-key-tool sx-s3-mode-arrow" aria-label={`Change to ${MODE_LABEL[otherMode]}`} data-testid="settings-mode-next" onClick={stepMode}>
          <span><ChevronRight size={22} strokeWidth={2.4} aria-hidden="true" /></span>
        </button>
      </div>

      <Group title="Appearance and Sound">
        <OpenRow
          label="Colour Mode"
          line="Light, dark, or the same as your device."
          value={COLOR_LABEL[colorMode]}
          icon={colorMode === 'dark' ? <Moon size={18} /> : colorMode === 'light' ? <Sun size={18} /> : <Monitor size={18} />}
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
              { value: 'light', label: 'Light', picture: <ColorTile kind="light" /> },
              { value: 'dark', label: 'Dark', picture: <ColorTile kind="dark" /> },
              { value: 'system', label: 'Match Device', picture: <ColorTile kind="system" /> },
            ]}
          />
        </OpenRow>
        <OpenRow
          label="Sound"
          line="Short sounds when you answer."
          value={soundOn ? 'On' : 'Off'}
          icon={soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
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
              { value: 'on', label: 'On', picture: <Volume2 size={30} aria-hidden="true" /> },
              { value: 'off', label: 'Off', picture: <VolumeX size={30} aria-hidden="true" /> },
            ]}
          />
        </OpenRow>
      </Group>

      <Group title="Sema" testId="settings-sema">
        <div className="sx-s3-sema" data-showing={prefs.showSema || undefined}>
          <div className="sx-s3-sema-stage" data-testid="settings-sema-preview">
            {prefs.showSema ? (
              <SettingsSema shape={prefs.semaShape} tail={prefs.semaTail} expression={prefs.semaExpression} />
            ) : (
              <span className="sx-s3-sema-hidden">Sema is hidden</span>
            )}
          </div>
          <div className="sx-s3-sema-choices">
            <h3 className="sx-s3-sub">Show Sema</h3>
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
            {prefs.showSema && (
              <>
                <h3 className="sx-s3-sub">Shape</h3>
                <Choices<SemaShapeName>
                  label="Shape"
                  look="chip"
                  testId="settings-sema-shape"
                  value={prefs.semaShape}
                  onChoose={next => saved(onPatchPrefs({ semaShape: next }), 'Sema shape')}
                  choices={SEMA_SHAPES.map(s => ({ value: s.id, label: s.label }))}
                />
                <h3 className="sx-s3-sub">Tail</h3>
                <Choices<SemaTailName>
                  label="Tail"
                  look="chip"
                  testId="settings-sema-tail"
                  value={prefs.semaTail}
                  onChoose={next => saved(onPatchPrefs({ semaTail: next }), 'Sema tail')}
                  choices={SEMA_TAILS.map(t => ({ value: t.id, label: t.label }))}
                />
                <h3 className="sx-s3-sub">Expression</h3>
                <Choices<SemaExpressionName>
                  label="Expression"
                  look="chip"
                  testId="settings-sema-expression"
                  value={prefs.semaExpression}
                  onChoose={next => saved(onPatchPrefs({ semaExpression: next }), 'Sema expression')}
                  choices={SEMA_EXPRESSIONS.map(e => ({ value: e.id, label: e.label }))}
                />
              </>
            )}
          </div>
        </div>
      </Group>

      <Group title="Getting Around">
        <OpenRow
          label="Where the Syntax Mark Goes"
          line="Pressing Syntax at the top takes you here."
          value={LOGO_LABEL[prefs.logoClickTarget]}
          icon={<MousePointerClick size={18} />}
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
              { value: 'home', label: 'Home' },
              { value: 'library', label: 'Library' },
            ]}
          />
        </OpenRow>
        {/* Closed for now (N78); the row comes back when the choice opens. */}
        {COURSE_LAYOUT_CHOICE_OPEN && (
          <OpenRow
            label="Course Layout"
            line="How a course's lessons are laid out."
            value={layoutLabel}
            icon={<BookPlus size={18} />}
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
          line="Walk through the first steps with Sema."
          icon={<RotateCcw size={18} />}
          open={false}
          onToggle={() => onNavigate('/welcome')}
          testId="settings-show-welcome"
        />
      </Group>

      <Slot id="settings.end@1" model={{}} className="sx-s3-slot" />

      <OpenRow
        label="Reset All Settings"
        line={atDefaults ? 'Everything is as it started.' : 'Colour, sound, Sema and the rest go back to how they started.'}
        value={atDefaults ? 'Already the Defaults' : undefined}
        open={openRow === 'reset'}
        onToggle={() => toggle('reset')}
        disabled={atDefaults}
        testId="settings-reset-all"
      >
        <InlineConfirm
          title="Reset All Settings?"
          body="Your courses and progress stay. Only these settings go back to how they started."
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
    </div>
  )
}

function ColorTile({ kind }: { kind: 'light' | 'dark' | 'system' }) {
  return (
    <span className="sx-s3-color-tile" data-kind={kind} aria-hidden="true">
      <span className="sx-s3-color-bar" />
      <span className="sx-s3-color-line" />
      <span className="sx-s3-color-line is-short" />
      {kind === 'system' ? <Monitor size={14} /> : kind === 'dark' ? <Moon size={14} /> : <Sun size={14} />}
    </span>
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
  const [adding, setAdding] = useState(false)
  const past = schools.flatMap(s => pastClassesForSchool(s.id))
  const toggle = (id: string) => {
    setLeavingId(null)
    setOpenId(current => (current === id ? null : id))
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
          body="It leaves your school tab. Your progress in its courses stays."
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
          <Key width="words" data-testid="settings-class-open" onClick={() => onNavigate(`/school/${encodeURIComponent(cls.schoolId)}/class/${encodeURIComponent(cls.id)}`)}>
            Open the Class
          </Key>
          <Key
            width="words"
            tone="quiet"
            data-testid="settings-class-pin"
            onClick={() => {
              togglePinClass(cls.id)
              logInfo('settings', 'settings.class_pinned', 'Changed a class pin.', { classId: cls.id })
            }}
          >
            <Pin size={16} aria-hidden="true" />
            {pinned ? 'Unpin' : 'Pin to the Front'}
          </Key>
          <Key width="words" tone="danger" data-testid="settings-class-leave" onClick={() => setLeavingId(cls.id)}>
            Leave
          </Key>
        </div>
      </div>
    )
  }

  return (
    <div className="sx-s3-list" data-testid="settings-classes">
      {schools.length === 0 && (
        <Group title="Your School">
          <p className="sx-s3-line">You have not joined a school yet. Join yours to see your classes.</p>
        </Group>
      )}
      {schools.map(school => (
        <Group key={school.id} title={school.name} testId={`settings-school-${school.id}`}>
          <div className="sx-s3-school-head">
            <SchoolCrest school={school} size={28} />
            <span>{student.gradesBySchool[school.id] ?? 'Your Classes'}</span>
          </div>
          {getOrderedSchoolClasses(student, school.id).map(cls => {
            const override = student.classOverrides[cls.id]
            const teacher = getDemoTeacher(override?.teacherId ?? cls.teacherId)
            const pinned = student.pinnedClassIds.includes(cls.id)
            const pair = COURSE_HUE_LINE_COLORS[cls.colour]
            return (
              <OpenRow
                key={cls.id}
                label={cls.name}
                line={pinned ? `${teacher.name}, pinned to the front` : teacher.name}
                icon={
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
        </Group>
      ))}

      <Group title="More">
        <OpenRow
          label={schools.length === 0 ? 'Join Your School' : 'Add a Class'}
          line="Find your school and your classes."
          icon={<School size={18} />}
          open={false}
          onToggle={() => setAdding(true)}
          testId="settings-add-class"
        />
        <OpenRow
          label="Past Classes"
          line="Classes from earlier school years."
          value={past.length === 0 ? 'None' : `${past.length}`}
          icon={<FolderClock size={18} />}
          open={openId === 'past'}
          onToggle={() => toggle('past')}
          testId="settings-past-classes"
        >
          {past.length === 0 ? (
            <p className="sx-s3-line">When a school year ends, its classes move here.</p>
          ) : (
            <div className="sx-s3-past">
              {past.map(cls => (
                <button
                  key={cls.id}
                  type="button"
                  className="sx-key-choice sx-s3-past-row"
                  data-testid={`settings-past-${cls.id}`}
                  onClick={() => onNavigate(`/school/${encodeURIComponent(cls.schoolId)}/class/${encodeURIComponent(cls.id)}`)}
                >
                  <span className="sx-s3-row-label">{cls.name}</span>
                  <span className="sx-s3-row-value">{cls.noLongerUsed ? 'No Longer Used' : cls.pastTerm ?? 'Last Year'}</span>
                </button>
              ))}
            </div>
          )}
        </OpenRow>
      </Group>

      <AddClassSheet
        open={adding}
        initialSchoolId={schools[0]?.id ?? null}
        showSema={showSema}
        onClose={() => setAdding(false)}
        onAdded={(_schoolId, count) => {
          setAdding(false)
          if (count > 0) onNotice?.(count === 1 ? 'Added 1 class' : `Added ${count} classes`)
        }}
      />
    </div>
  )
}

/* ------------------------------------------------------------- courses -- */

function CoursesSection({ onNavigate, onNotice, addSheet, addOpen, onAddOpen }: SettingsV3Props) {
  const { extensions } = useSiteCourses()
  const account = useAccount()
  const [openId, setOpenId] = useState<string | null>(null)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [repaired, setRepaired] = useState<Set<string>>(() => new Set())
  const items = useMemo(() => {
    const broken: Record<string, string> = {}
    return buildExtensionItems(extensions, broken).map(item => (repaired.has(item.id) ? { ...item, brokenReason: null } : item))
  }, [extensions, repaired])
  const courses = items.filter(i => i.kind === 'course')
  const tools = items.filter(i => i.kind === 'tool')

  const toggleRow = (id: string) => {
    setRemovingId(null)
    if (addOpen) onAddOpen(false)
    setOpenId(current => (current === id ? null : id))
  }

  const valueOf = (item: ExtensionItemView) => (item.brokenReason ? 'Needs Repair' : item.record.enabled ? 'On' : 'Off')

  const toggleOn = (item: ExtensionItemView) => {
    const next = !item.record.enabled
    setSiteExtensionEnabled(item.id, next)
    logInfo('extensions', next ? 'extensions.turned_on' : 'extensions.turned_off', `${item.name} turned ${next ? 'on' : 'off'}.`, { kind: item.kind }, { id: item.id })
    onNotice?.(next ? `${item.name} is on` : `${item.name} is off`)
  }

  const panel = (item: ExtensionItemView) => {
    if (removingId === item.id) {
      return (
        <InlineConfirm
          title={`Remove ${item.name}?`}
          body={
            item.kind === 'course'
              ? account
                ? 'This takes the course out of your library. Your progress stays saved unless you delete it in Profile. You can add it again later.'
                : 'Removing keeps your progress. You can add it again later.'
              : 'Removing takes this tool off this device. You can add it again later.'
          }
          confirmLabel="Remove"
          cancelLabel="Keep It"
          testId="extensions-remove-dialog"
          onCancel={() => setRemovingId(null)}
          onConfirm={() => {
            setRemovingId(null)
            setOpenId(null)
            if (removeSiteExtension(item.id)) {
              logInfo('extensions', 'extensions.removed', `Removed ${item.name}.`, { kind: item.kind }, { id: item.id })
              onNotice?.(`${item.name} removed`)
            }
          }}
        />
      )
    }
    return (
      <div className="sx-s3-course-panel">
        <p className="sx-s3-line">{item.brokenReason ?? `${item.kindLabel}, ${item.authorLabel}`}</p>
        <div className="sx-s3-keys">
          {item.kind === 'course' && (
            <Key width="words" data-testid={`extension-course-open-${item.id}`} onClick={() => onNavigate(`/course/${encodeURIComponent(item.id)}`)}>
              Open the Course
            </Key>
          )}
          {item.brokenReason ? (
            <Key
              width="words"
              data-testid={`extension-repair-${item.id}`}
              onClick={() => {
                repairExtensionRecord(item)
                setRepaired(prev => new Set(prev).add(item.id))
                logInfo('extensions', 'extensions.repaired', `Repaired ${item.name}.`, { kind: item.kind }, { id: item.id })
                onNotice?.(`${item.name} repaired`)
              }}
            >
              Repair
            </Key>
          ) : (
            <Key width="words" tone="quiet" role="switch" aria-checked={item.record.enabled} data-testid={`extension-toggle-${item.id}`} onClick={() => toggleOn(item)}>
              {item.record.enabled ? 'Turn Off' : 'Turn On'}
            </Key>
          )}
          <Key width="words" tone="danger" data-testid={`extension-remove-${item.id}`} onClick={() => setRemovingId(item.id)}>
            Remove
          </Key>
        </div>
      </div>
    )
  }

  const row = (item: ExtensionItemView) => (
    <div key={item.id} className="sx-s3-ext" data-testid={`extension-row-${item.id}`} data-enabled={item.record.enabled || undefined}>
      <OpenRow
        label={item.name}
        line={item.brokenReason ? 'Stopped working. Open it to repair.' : item.authorLabel}
        value={valueOf(item)}
        icon={item.kind === 'tool' ? <Wrench size={18} /> : <BookPlus size={18} />}
        open={openId === item.id}
        onToggle={() => toggleRow(item.id)}
        testId={`extension-open-${item.id}`}
      >
        {panel(item)}
      </OpenRow>
      {!item.record.enabled && <span className="sx-sr-only" data-testid={`extension-off-label-${item.id}`}>Off</span>}
      <Slot id="extensions.row.actions@1" model={{ record: item.record, isBroken: Boolean(item.brokenReason) }} className="sx-s3-slot" />
    </div>
  )

  return (
    <div className="sx-s3-list" data-testid="settings-courses">
      <OpenRow
        label="Add a Course"
        line="Syntax's own courses, or one from a file or a link."
        icon={<BookPlus size={18} />}
        open={addOpen}
        onToggle={() => {
          setOpenId(null)
          onAddOpen(!addOpen)
        }}
        testId="settings-add-course"
      >
        <div className="sx-s3-add">{addSheet}</div>
      </OpenRow>

      <Group title="Your Courses">
        {courses.length === 0 ? (
          <p className="sx-s3-line" data-testid="extensions-state-empty">Nothing added yet. Add a course above to begin.</p>
        ) : (
          <div className="sx-s3-rows" data-testid="page-extensions">{courses.map(row)}</div>
        )}
      </Group>

      {tools.length > 0 && <Group title="Tools">{tools.map(row)}</Group>}
    </div>
  )
}
