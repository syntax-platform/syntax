import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import {
  BookPlus,
  ChevronLeft,
  ChevronRight,
  FolderClock,
  Monitor,
  Moon,
  Pin,
  RotateCcw,
  School,
  Sparkles,
  Sun,
  Volume2,
  Wrench,
} from 'lucide-react'
import { SEMA_SHAPES, SEMA_TAILS, type SemaShapeName, type SemaTailName } from '../../sema/bloub'
import type { ColorModePreference } from '../../core/theme/colorMode'
import { logInfo, logWarn } from '../../core/log'
import { Slot } from '../../slots/Part'
import { Sheet } from '../../ui/sheet'
import { Key } from '../../ui/key'
import { ConfirmDialog } from '../../ui/dialog'
import { useAccount } from '../../account'
import { removeSiteExtension, setSiteExtensionEnabled, useSiteCourses } from '../../courses'
import { COURSE_LAYOUT_CHOICE_OPEN, COURSE_LAYOUTS, type CourseLayout } from '../../course/courseLayout'
import { ModePreview } from '../../v3/ModePreview'
import { TeacherAvatar } from '../../v3/TeacherAvatar'
import { getDemoTeacher, pastClassesForSchool, type DemoClass } from '../../v3/demoData'
import {
  getJoinedSchools,
  getOrderedSchoolClasses,
  leaveClass,
  setStudentMode,
  togglePinClass,
  useStudentState,
  type StudentMode,
} from '../../v3/studentStore'
import { AddClassSheet } from '../../school/AddClassSheet'
import { EditClassSheet } from '../../school/EditClassSheet'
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
  /** The Add a Course sheet: what it shows (the Add screen), and whether it is open. */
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

type GeneralSheet = 'color' | 'sound' | 'sema' | 'logo' | 'layout' | null

/**
 * Settings (EXPERIENCE.md section 9). Opening it swaps the tab bar for its sections (the frame does
 * that); each section is a short list of rows, each a 3D button showing its current value. Pressing
 * a row slides up a sheet with that one setting's choices; choosing closes it.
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

/* ---------------------------------------------------------------- rows -- */

function Row({
  label,
  value,
  icon,
  onPress,
  testId,
  quiet = false,
}: {
  label: string
  value?: string
  icon?: ReactNode
  onPress: () => void
  testId: string
  quiet?: boolean
}) {
  return (
    <button type="button" className="sx-key-choice sx-s3-row" data-quiet={quiet || undefined} data-testid={testId} onClick={onPress}>
      {icon && <span className="sx-s3-row-icon" aria-hidden="true">{icon}</span>}
      <span className="sx-s3-row-label">{label}</span>
      {value !== undefined && <span className="sx-s3-row-value" data-testid={`${testId}-value`}>{value}</span>}
      <ChevronRight className="sx-s3-row-go" size={18} strokeWidth={2.2} aria-hidden="true" />
    </button>
  )
}

function Choices<T extends string>({
  choices,
  value,
  onChoose,
  testId,
  label,
  wide = false,
}: {
  label: string
  choices: readonly { value: T; label: string; picture?: ReactNode }[]
  value: T
  onChoose: (next: T) => void
  testId: string
  wide?: boolean
}) {
  return (
    <div className="sx-s3-choices" data-wide={wide || undefined} role="radiogroup" aria-label={label} data-testid={testId} onKeyDown={moveFocus}>
      {choices.map(choice => (
        <button
          key={choice.value}
          type="button"
          role="radio"
          aria-checked={choice.value === value}
          tabIndex={choice.value === value ? 0 : -1}
          className="sx-key-choice sx-s3-choice"
          data-layout="tile"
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

/** Arrow keys move between choices; Enter or Space chooses, so looking around never closes the sheet. */
function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
  if (step === 0) return
  const radios = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'))
  const at = radios.indexOf(document.activeElement as HTMLButtonElement)
  if (at < 0) return
  event.preventDefault()
  radios[(at + step + radios.length) % radios.length]?.focus()
}

/* ------------------------------------------------------------- general -- */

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
  const [sheet, setSheet] = useState<GeneralSheet>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const atDefaults = isAtDefaultSettings({ colorMode, soundOn, prefs })

  const saved = (ok: boolean | void, what: string) => {
    if (ok === false) {
      const message = 'Could not save that change. Check your browser settings and try again.'
      logWarn('settings', 'settings.save_failed', message, { what })
      onNotice?.(message)
      return
    }
    logInfo('settings', 'settings.changed', `Changed ${what}.`, { what })
  }

  const choose = <T,>(apply: (next: T) => boolean | void, what: string) => (next: T) => {
    saved(apply(next), what)
    setSheet(null)
  }

  const otherMode: StudentMode = student.mode === 'school' ? 'solo' : 'school'
  const stepMode = () => {
    setStudentMode(otherMode)
    logInfo('settings', 'settings.mode_changed', `Changed to ${MODE_LABEL[otherMode]}.`, { mode: otherMode })
  }

  const shapeLabel = SEMA_SHAPES.find(s => s.id === prefs.semaShape)?.label ?? prefs.semaShape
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

      <Row label="Colour Mode" value={COLOR_LABEL[colorMode]} icon={<Sun size={18} />} testId="settings-color-mode" onPress={() => setSheet('color')} />
      <Row label="Sound" value={soundOn ? 'On' : 'Off'} icon={<Volume2 size={18} />} testId="settings-sound" onPress={() => setSheet('sound')} />
      <Row label="Sema" value={prefs.showSema ? shapeLabel : 'Hidden'} icon={<Sparkles size={18} />} testId="settings-sema" onPress={() => setSheet('sema')} />
      <Row label="Where the Syntax Mark Goes" value={LOGO_LABEL[prefs.logoClickTarget]} icon={<Monitor size={18} />} testId="settings-logo-target" onPress={() => setSheet('logo')} />
      {/* Closed for now (N78); the row comes back when the choice opens. */}
      {COURSE_LAYOUT_CHOICE_OPEN && (
        <Row label="Course Layout" value={layoutLabel} icon={<BookPlus size={18} />} testId="settings-course-layout" onPress={() => setSheet('layout')} />
      )}
      <Row label="Show the Welcome Again" icon={<RotateCcw size={18} />} testId="settings-show-welcome" onPress={() => onNavigate('/welcome')} />

      <Slot id="settings.end@1" model={{}} className="sx-s3-slot" />

      <Row label="Reset" value={atDefaults ? 'Nothing to Reset' : undefined} quiet={true} testId="settings-reset-all" onPress={() => setConfirmReset(true)} />

      <Sheet open={sheet === 'color'} onClose={() => setSheet(null)} title="Colour Mode" testId="settings-sheet-color">
        <Choices<ColorModePreference>
          testId="settings-color-choice"
            label="Colour Mode"
          value={colorMode}
          onChoose={choose(onChangeColorMode, 'color mode')}
          choices={[
            { value: 'light', label: 'Light', picture: <ColorTile kind="light" /> },
            { value: 'dark', label: 'Dark', picture: <ColorTile kind="dark" /> },
            { value: 'system', label: 'Match Device', picture: <ColorTile kind="system" /> },
          ]}
        />
      </Sheet>

      <Sheet open={sheet === 'sound'} onClose={() => setSheet(null)} title="Sound" testId="settings-sheet-sound">
        <Choices<'on' | 'off'>
          testId="settings-sound-choice"
            label="Sound"
          value={soundOn ? 'on' : 'off'}
          onChoose={choose((next: 'on' | 'off') => onChangeSound(next === 'on'), 'sound')}
          choices={[
            { value: 'on', label: 'On', picture: <Volume2 size={26} aria-hidden="true" /> },
            { value: 'off', label: 'Off', picture: <Volume2 size={26} aria-hidden="true" className="sx-s3-muted" /> },
          ]}
        />
      </Sheet>

      <Sheet open={sheet === 'sema'} onClose={() => setSheet(null)} title="Sema" testId="settings-sheet-sema" width="wide">
        <div className="sx-s3-sema">
          <div className="sx-s3-sema-stage" data-testid="settings-sema-preview">
            {prefs.showSema && <SettingsSema shape={prefs.semaShape} tail={prefs.semaTail} expression={prefs.semaExpression} />}
          </div>
          <h3 className="sx-s3-sub">Show Sema</h3>
          <Choices<'on' | 'off'>
            testId="settings-show-sema"
            label="Show Sema"
            value={prefs.showSema ? 'on' : 'off'}
            onChoose={next => saved(onPatchPrefs({ showSema: next === 'on' }), 'show Sema')}
            choices={[
              { value: 'on', label: 'Show' },
              { value: 'off', label: 'Hide' },
            ]}
          />
          <h3 className="sx-s3-sub">Shape</h3>
          <Choices<SemaShapeName>
            testId="settings-sema-shape"
            label="Shape"
            wide={true}
            value={prefs.semaShape}
            onChoose={next => saved(onPatchPrefs({ semaShape: next }), 'Sema shape')}
            choices={SEMA_SHAPES.map(s => ({ value: s.id, label: s.label }))}
          />
          <h3 className="sx-s3-sub">Tail</h3>
          <Choices<SemaTailName>
            testId="settings-sema-tail"
            label="Tail"
            wide={true}
            value={prefs.semaTail}
            onChoose={next => saved(onPatchPrefs({ semaTail: next }), 'Sema tail')}
            choices={SEMA_TAILS.map(t => ({ value: t.id, label: t.label }))}
          />
          <Key width="full" data-testid="settings-sema-done" onClick={() => setSheet(null)}>
            Done
          </Key>
        </div>
      </Sheet>

      <Sheet open={sheet === 'logo'} onClose={() => setSheet(null)} title="Where the Syntax Mark Goes" testId="settings-sheet-logo">
        <p className="sx-s3-sheet-line">Pressing the Syntax mark at the top takes you here.</p>
        <Choices<LogoClickTarget>
          testId="settings-logo-choice"
            label="Where the Syntax Mark Goes"
          value={prefs.logoClickTarget}
          onChoose={choose((next: LogoClickTarget) => onPatchPrefs({ logoClickTarget: next }), 'where the Syntax mark goes')}
          choices={[
            { value: 'home', label: 'Home' },
            { value: 'library', label: 'Library' },
          ]}
        />
      </Sheet>

      <Sheet open={sheet === 'layout'} onClose={() => setSheet(null)} title="Course Layout" testId="settings-sheet-layout">
        <p className="sx-s3-sheet-line">How a course's lessons are laid out.</p>
        <Choices<CourseLayout>
          testId="settings-layout-choice"
            label="Course Layout"
          wide={true}
          value={prefs.courseLayout}
          onChoose={choose((next: CourseLayout) => onPatchPrefs({ courseLayout: next }), 'course layout')}
          choices={COURSE_LAYOUTS.map(l => ({ value: l.value, label: l.label }))}
        />
      </Sheet>

      <ConfirmDialog
        open={confirmReset}
        title="Reset All Settings?"
        body={atDefaults ? 'Everything is already as it started.' : 'Colour mode, sound, Sema and the rest go back to how they started. Your courses and progress stay.'}
        confirmLabel="Reset"
        confirmTone="danger"
        onConfirm={() => {
          setConfirmReset(false)
          const ok = onResetAllSettings()
          saved(ok, 'every setting back to the start')
          if (ok !== false) onNotice?.('Settings reset')
        }}
        onCancel={() => setConfirmReset(false)}
        testId="settings-reset-dialog"
      />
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
  const [open, setOpen] = useState<DemoClass | null>(null)
  const [editing, setEditing] = useState<DemoClass | null>(null)
  const [leaving, setLeaving] = useState<DemoClass | null>(null)
  const [adding, setAdding] = useState(false)
  const [pastOpen, setPastOpen] = useState(false)
  const past = schools.flatMap(s => pastClassesForSchool(s.id))

  return (
    <div className="sx-s3-list" data-testid="settings-classes">
      {schools.length === 0 && <p className="sx-s3-none">No school yet. Add a class to join yours.</p>}
      {schools.map(school => (
        <div key={school.id} className="sx-s3-group" data-testid={`settings-school-${school.id}`}>
          <h2 className="sx-s3-group-title">{school.name}</h2>
          {getOrderedSchoolClasses(student, school.id).map(cls => {
            const teacher = getDemoTeacher(cls.teacherId)
            const pinned = student.pinnedClassIds.includes(cls.id)
            return (
              <Row
                key={cls.id}
                label={cls.name}
                value={pinned ? `Pinned, ${teacher.name}` : teacher.name}
                icon={<TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={28} />}
                testId={`settings-class-${cls.id}`}
                onPress={() => setOpen(cls)}
              />
            )
          })}
        </div>
      ))}
      <Row label="Add a Class" icon={<School size={18} />} testId="settings-add-class" onPress={() => setAdding(true)} />
      <Row label="Past Classes" value={past.length === 0 ? 'None' : undefined} icon={<FolderClock size={18} />} testId="settings-past-classes" onPress={() => setPastOpen(true)} />

      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open?.name ?? 'Class'} testId="settings-sheet-class">
        {open && (
          <div className="sx-s3-actions">
            <Key width="full" tone="quiet" data-testid="settings-class-open" onClick={() => { const c = open; setOpen(null); onNavigate(`/school/${encodeURIComponent(c.schoolId)}/class/${encodeURIComponent(c.id)}`) }}>
              Open the Class
            </Key>
            <Key width="full" tone="quiet" data-testid="settings-class-pin" onClick={() => { togglePinClass(open.id); logInfo('settings', 'settings.class_pinned', 'Changed a class pin.', { classId: open.id }); setOpen(null) }}>
              <Pin size={18} aria-hidden="true" />
              {student.pinnedClassIds.includes(open.id) ? 'Unpin' : 'Pin'}
            </Key>
            <Key width="full" tone="quiet" data-testid="settings-class-edit" onClick={() => { setEditing(open); setOpen(null) }}>
              Change Teacher or Grade
            </Key>
            <Key width="full" tone="danger" data-testid="settings-class-leave" onClick={() => { setLeaving(open); setOpen(null) }}>
              Leave
            </Key>
          </div>
        )}
      </Sheet>

      <Sheet open={pastOpen} onClose={() => setPastOpen(false)} title="Past Classes" testId="settings-sheet-past">
        {past.length === 0 ? (
          <p className="sx-s3-sheet-line">When a school year ends, its classes move here.</p>
        ) : (
          <ul className="sx-s3-past">
            {past.map(cls => (
              <li key={cls.id}>
                <span className="sx-s3-past-name">{cls.name}</span>
                <span className="sx-s3-past-when">{cls.noLongerUsed ? 'No Longer Used' : cls.pastTerm ?? 'Last Year'}</span>
              </li>
            ))}
          </ul>
        )}
      </Sheet>

      <EditClassSheet cls={editing} open={editing !== null} onClose={() => setEditing(null)} onSaved={msg => onNotice?.(msg)} />
      <AddClassSheet
        open={adding}
        initialSchoolId={schools[0]?.id ?? null}
        showSema={showSema}
        onClose={() => setAdding(false)}
        onAdded={() => setAdding(false)}
      />
      <ConfirmDialog
        open={leaving !== null}
        title={`Leave ${leaving?.name ?? 'this class'}?`}
        body="It leaves your school tab. Your progress in its courses stays."
        confirmLabel="Leave"
        confirmTone="danger"
        onConfirm={() => {
          if (leaving) {
            leaveClass(leaving.id)
            logInfo('settings', 'settings.class_left', `Left ${leaving.name}.`, { classId: leaving.id })
            onNotice?.(`Left ${leaving.name}`)
          }
          setLeaving(null)
        }}
        onCancel={() => setLeaving(null)}
        testId="settings-leave-dialog"
      />
    </div>
  )
}

/* ------------------------------------------------------------- courses -- */

function CoursesSection({ onNavigate, onNotice, addSheet, addOpen, onAddOpen }: SettingsV3Props) {
  const { extensions } = useSiteCourses()
  const account = useAccount()
  const [open, setOpen] = useState<ExtensionItemView | null>(null)
  const [removing, setRemoving] = useState<ExtensionItemView | null>(null)
  const [repaired, setRepaired] = useState<Set<string>>(() => new Set())
  const items = useMemo(() => {
    const broken: Record<string, string> = {}
    return buildExtensionItems(extensions, broken).map(item =>
      repaired.has(item.id) ? { ...item, brokenReason: null } : item,
    )
  }, [extensions, repaired])
  const courses = items.filter(i => i.kind === 'course')
  const tools = items.filter(i => i.kind === 'tool')
  // The sheet shows the live record, so a change made in it shows at once.
  const live = open ? items.find(i => i.id === open.id) ?? null : null

  const valueOf = (item: ExtensionItemView) =>
    item.brokenReason ? 'Needs Repair' : item.record.enabled ? 'On' : 'Off'

  const toggle = (item: ExtensionItemView) => {
    const next = !item.record.enabled
    setSiteExtensionEnabled(item.id, next)
    logInfo('extensions', next ? 'extensions.turned_on' : 'extensions.turned_off', `${item.name} turned ${next ? 'on' : 'off'}.`, { kind: item.kind }, { id: item.id })
    onNotice?.(next ? `${item.name} is on` : `${item.name} is off`)
  }

  const row = (item: ExtensionItemView) => (
    <div key={item.id} className="sx-s3-ext" data-testid={`extension-row-${item.id}`} data-enabled={item.record.enabled || undefined}>
      <Row
        label={item.name}
        value={valueOf(item)}
        icon={item.kind === 'tool' ? <Wrench size={18} /> : <BookPlus size={18} />}
        testId={`extension-open-${item.id}`}
        onPress={() => setOpen(item)}
      />
      {!item.record.enabled && (
        <span className="sx-sr-only" data-testid={`extension-off-label-${item.id}`}>Off</span>
      )}
      <Slot id="extensions.row.actions@1" model={{ record: item.record, isBroken: Boolean(item.brokenReason) }} className="sx-s3-slot" />
    </div>
  )

  return (
    <div className="sx-s3-list" data-testid="settings-courses">
      <Row label="Add a Course" icon={<BookPlus size={18} />} testId="settings-add-course" onPress={() => onAddOpen(true)} />

      {courses.length === 0 ? (
        <p className="sx-s3-none" data-testid="extensions-state-empty">Nothing added yet. Add a course to begin.</p>
      ) : (
        <div className="sx-s3-group" data-testid="page-extensions">
          <h2 className="sx-s3-group-title">Installed</h2>
          {courses.map(row)}
        </div>
      )}
      {tools.length > 0 && (
        <div className="sx-s3-group">
          <h2 className="sx-s3-group-title">Tools</h2>
          {tools.map(row)}
        </div>
      )}

      <Sheet open={live !== null} onClose={() => setOpen(null)} title={live?.name ?? 'Course'} testId="settings-sheet-course">
        {live && (
          <div className="sx-s3-actions">
            <p className="sx-s3-sheet-line">{live.brokenReason ?? `${live.kindLabel}, ${live.authorLabel}`}</p>
            {live.kind === 'course' && (
              <Key width="full" tone="quiet" data-testid={`extension-course-open-${live.id}`} onClick={() => { setOpen(null); onNavigate(`/course/${encodeURIComponent(live.id)}`) }}>
                Open the Course
              </Key>
            )}
            {live.brokenReason ? (
              <Key width="full" data-testid={`extension-repair-${live.id}`} onClick={() => {
                repairExtensionRecord(live)
                setRepaired(prev => new Set(prev).add(live.id))
                logInfo('extensions', 'extensions.repaired', `Repaired ${live.name}.`, { kind: live.kind }, { id: live.id })
                onNotice?.(`${live.name} repaired`)
              }}>
                Repair
              </Key>
            ) : (
              <Key width="full" tone="quiet" role="switch" aria-checked={live.record.enabled} data-testid={`extension-toggle-${live.id}`} onClick={() => toggle(live)}>
                {live.record.enabled ? 'Turn Off' : 'Turn On'}
              </Key>
            )}
            <Key width="full" tone="danger" data-testid={`extension-remove-${live.id}`} onClick={() => { setRemoving(live); setOpen(null) }}>
              Remove
            </Key>
          </div>
        )}
      </Sheet>

      <Sheet open={addOpen} onClose={() => onAddOpen(false)} title="Add a Course" testId="settings-sheet-add" width="wide">
        <div className="sx-s3-add">{addOpen && addSheet}</div>
      </Sheet>

      <ConfirmDialog
        open={removing !== null}
        title={`Remove ${removing?.name ?? ''}?`}
        body={
          removing?.kind === 'course'
            ? account
              ? 'This takes the course out of your library. Your progress stays saved unless you delete it in Profile. You can add it again later.'
              : 'Removing keeps your progress. You can add it again later.'
            : 'Removing takes this tool off this device. You can add it again later.'
        }
        confirmLabel="Remove"
        confirmTone="danger"
        onConfirm={() => {
          const target = removing
          setRemoving(null)
          if (target && removeSiteExtension(target.id)) {
            logInfo('extensions', 'extensions.removed', `Removed ${target.name}.`, { kind: target.kind }, { id: target.id })
            onNotice?.(`${target.name} removed`)
          }
        }}
        onCancel={() => setRemoving(null)}
        testId="extensions-remove-dialog"
      />
    </div>
  )
}
