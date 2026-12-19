import { useRef, useState, type CSSProperties } from 'react'
import { playSound } from '../sound'
import { ChevronDown, Download, Settings, SlidersHorizontal, Trash2, X } from 'lucide-react'
import { CapsuleControl, type CapsuleChoice } from '../../components/capsule/CapsuleControl'
import type { CourseCoverCourse } from '../../components/CourseCover'
import { COURSE_HUE_LINE_COLORS } from '../../components/courseColors'
import type { ColorModePreference } from '../theme/colorMode'
import { Button, IconButton, Switch, TextInput } from '../../ui/action'
import { CourseCard, CourseTile, PlusTile } from '../../ui/card'
import { CountMark } from '../../ui/countMark'
import { PressFace, PressName } from '../../ui/key'
import { ConfirmDialog } from '../../ui/dialog'
import { Island, IslandHeader, NotchedIsland } from '../../ui/island'
import { Key } from '../../ui/key'
import { Lane } from '../../ui/lane'
import { MenuGroupLabel, MenuItem, MenuPanel, MenuRadioItem, MenuSeparator } from '../../ui/menu'
import { Sheet } from '../../ui/sheet'
import { LoadingBlock, StateBlock } from '../../ui/state'
import './uiKit.css'

export interface UiKitPageProps {
  colorMode: ColorModePreference
  onChangeColorMode: (next: ColorModePreference) => void
}

const YEAR_CHOICES: readonly CapsuleChoice<string>[] = [
  { value: 'rolling', label: 'Rolling year' },
  { value: '2026', label: '2026' },
  { value: '2025', label: '2025' },
]

const SUBJECT_CHOICES: readonly CapsuleChoice<string>[] = [
  'Math', 'Physics', 'Chemistry', 'Biology', 'Computing', 'Music', 'Writing', 'History',
].map(name => ({ value: name.toLowerCase(), label: name }))

const PERIOD_CHOICES: readonly CapsuleChoice<string>[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]

const THEME_CHOICES: readonly CapsuleChoice<ColorModePreference>[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Auto' },
]

const DEMO_COURSES: readonly CourseCoverCourse[] = [
  {
    id: 'demo-analytic',
    name: 'Analytic Geometry',
    completedLessons: 5,
    totalLessons: 8,
    hasOpenedLesson: true,
    hue: 'blue',
    art: 'slope',
  },
  {
    id: 'demo-code',
    name: 'Thinking in Code',
    completedLessons: 2,
    totalLessons: 10,
    hasOpenedLesson: true,
    hue: 'violet',
    art: 'path',
  },
  {
    id: 'demo-curves',
    name: 'Curves in Motion',
    completedLessons: 0,
    totalLessons: 6,
    hasOpenedLesson: false,
    hue: 'teal',
    art: 'wave',
  },
  {
    id: 'demo-logic',
    name: 'Proof and Logic',
    completedLessons: 6,
    totalLessons: 6,
    hasOpenedLesson: true,
    hue: 'amber',
    art: 'slope',
  },
  {
    id: 'demo-data',
    name: 'Data Patterns',
    completedLessons: 1,
    totalLessons: 7,
    hasOpenedLesson: true,
    hue: 'emerald',
    art: 'path',
  },
]

export function UiKitPage({ colorMode, onChangeColorMode }: UiKitPageProps) {
  const [yearChoice, setYearChoice] = useState('rolling')
  const [subjectChoice, setSubjectChoice] = useState('math')
  const [periodChoice, setPeriodChoice] = useState('week')
  const [soundsOn, setSoundsOn] = useState(false)
  const [semaOn, setSemaOn] = useState(true)
  const [linkInput, setLinkInput] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [orderChoice, setOrderChoice] = useState<'active' | 'recent' | 'name'>('active')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [progressStep, setProgressStep] = useState(1)
  const menuTriggerRef = useRef<HTMLButtonElement>(null)

  return (
    <section className="sx-uikit-page" aria-label="UI kit" data-testid="page-dev-ui">
      <header className="sx-uikit-head">
        <div className="sx-uikit-title-row">
          <h1 className="sx-uikit-title">UI kit</h1>
          <CountMark value={10} label="10 shared parts" />
        </div>
        <CapsuleControl
          choices={THEME_CHOICES}
          value={colorMode}
          onChange={onChangeColorMode}
          ariaLabel="Color mode"
          testId="uikit-theme-switch"
        />
      </header>

      <p className="sx-uikit-lead">
        Shared primitives for Thick tabs, notched outlines, count marks, actions, menus, course
        cards, Lanes, state blocks, sheets, and dialogs.
      </p>

      <h2 className="sx-uikit-section-label">Thick tab (Island)</h2>
      <div className="sx-uikit-grid-2">
        <Island data-testid="uikit-island-plain">
          <IslandHeader
            title="Plain Thick tab"
            subtitle="2px --sx-tab-line outline, 22px radius, page background, no shadow."
            count={<CountMark value={3} label="3 items" />}
          />
          <div className="sx-uikit-rows">
            <div className="sx-uikit-row">
              <span>Grouped with hairlines</span>
              <span className="sx-uikit-row-meta">1px var(--sx-border)</span>
            </div>
            <div className="sx-uikit-row">
              <span>Never nested boxes</span>
              <span className="sx-uikit-row-meta">Space, hairline, or heading</span>
            </div>
            <div className="sx-uikit-row">
              <span>Responsive padding</span>
              <span className="sx-uikit-row-meta">24px desk, 18px phone</span>
            </div>
          </div>
        </Island>

        <Island interactive={true} data-testid="uikit-island-interactive">
          <IslandHeader
            title="Interactive Thick tab"
            subtitle="Used only when the whole tab is a link or action. Hover shifts the border to --sx-ink-subtle with no lift or rotation."
          />
          <div className="sx-uikit-rows">
            <div className="sx-uikit-row">
              <span>Border at rest</span>
              <span className="sx-uikit-row-meta">var(--sx-tab-line)</span>
            </div>
            <div className="sx-uikit-row">
              <span>Border on hover</span>
              <span className="sx-uikit-row-meta">var(--sx-ink-subtle)</span>
            </div>
          </div>
        </Island>
      </div>

      <h2 className="sx-uikit-section-label">Notch (NotchedIsland)</h2>
      <div className="sx-uikit-grid-2">
        <NotchedIsland
          notchSize={144}
          notchGap={10}
          notchAlign="center"
          data-testid="uikit-notched-center-144"
          notch={<div className="sx-uikit-avatar">144</div>}
        >
          <div className="sx-uikit-notch-copy is-center">
            <h3 className="sx-uikit-notch-title">Centre notch, 144px</h3>
            <p className="sx-uikit-notch-sub">Profile desktop avatar size, 10px gap, 10px joins.</p>
          </div>
        </NotchedIsland>

        <NotchedIsland
          notchSize={120}
          notchGap={10}
          notchAlign="center"
          data-testid="uikit-notched-center-120"
          notch={<div className="sx-uikit-avatar">120</div>}
        >
          <div className="sx-uikit-notch-copy is-center">
            <h3 className="sx-uikit-notch-title">Centre notch, 120px</h3>
            <p className="sx-uikit-notch-sub">Profile phone avatar size, 10px gap, 10px joins.</p>
          </div>
        </NotchedIsland>

        <NotchedIsland
          notchSize={96}
          notchGap={10}
          notchAlign="start"
          data-testid="uikit-notched-start-96"
          notch={<div className="sx-uikit-avatar is-sm">96</div>}
        >
          <div className="sx-uikit-notch-copy">
            <h3 className="sx-uikit-notch-title">Start notch, 96px</h3>
            <p className="sx-uikit-notch-sub">Left-aligned cutout, 10px gap.</p>
          </div>
        </NotchedIsland>

        <NotchedIsland
          notchSize={72}
          notchGap={8}
          notchAlign="start"
          data-testid="uikit-notched-start-72"
          notch={<div className="sx-uikit-avatar is-sm">72</div>}
        >
          <div className="sx-uikit-notch-copy">
            <h3 className="sx-uikit-notch-title">Start notch, 72px</h3>
            <p className="sx-uikit-notch-sub">Compact left-aligned cutout, 8px gap.</p>
          </div>
        </NotchedIsland>
      </div>

      <h2 className="sx-uikit-section-label">Count mark</h2>
      <Island data-testid="uikit-count-marks">
        <IslandHeader
          title="Count mark"
          subtitle="Outline shape in the Thick tab language (not a pill): 1.5px --sx-tab-line SVG stroke, radius 7px, height 20px, 12px tabular numbers."
        />
        <div className="sx-uikit-counts">
          <span className="sx-uikit-count-sample">
            <span>Library</span>
            <CountMark value={39} label="39 courses" data-testid="uikit-count-library" />
          </span>
          <span className="sx-uikit-count-sample">
            <span>Courses and Tools</span>
            <CountMark value={15} label="15 tools" data-testid="uikit-count-extensions" />
          </span>
          <span className="sx-uikit-count-sample">
            <span>Filtered</span>
            <CountMark>4 of 12 courses</CountMark>
          </span>
          <span className="sx-uikit-count-sample">
            <span>Empty</span>
            <CountMark value={0} label="0 items" />
          </span>
        </div>
      </Island>

      <h2 className="sx-uikit-section-label">Raised key (ui/key)</h2>
      <Island data-testid="uikit-keys">
        <IslandHeader
          title="Raised keys"
          subtitle="A face on a darker side. Press: down in 70 ms. Let go: back up in 220 ms with a little spring."
        />
        <div className="sx-uikit-action-group">
          <div className="sx-uikit-action-row">
            <Key width="words" data-testid="uikit-key-ink">Continue</Key>
            <Key width="words" tone="quiet" data-testid="uikit-key-quiet">Not Now</Key>
            <Key width="words" tone="danger" data-testid="uikit-key-danger">Delete Everything</Key>
            <Key width="words" waiting>Waiting</Key>
          </div>
          <div className="sx-uikit-action-row">
            <Key size="small" width="words" tone="quiet" data-testid="uikit-key-small">
              <Download strokeWidth={2} aria-hidden="true" />Download a Backup
            </Key>
            <Key size="small" width="words" tone="danger" data-testid="uikit-key-small-danger">
              <Trash2 strokeWidth={2} aria-hidden="true" />Delete
            </Key>
            <Key size="small" width="words" disabled>Turned Off</Key>
          </div>
        </div>
      </Island>

      <h2 className="sx-uikit-section-label">Actions, switches, and inputs (ui/action)</h2>
      <Island data-testid="uikit-actions">
        <IslandHeader
          title="Buttons, boolean switches, and inputs"
          subtitle="14px corners for general buttons, 44px touch targets, 3:1 control boundaries for off switches and resting text inputs."
        />
        <div className="sx-uikit-action-group">
          <div className="sx-uikit-action-row">
            <Button variant="primary" data-testid="uikit-btn-primary">
              Continue
            </Button>
            <Button variant="outline" data-testid="uikit-btn-outline">
              Add a course
            </Button>
            <Button variant="quiet" data-testid="uikit-btn-quiet">
              Cancel
            </Button>
            <Button variant="danger-outline" data-testid="uikit-btn-danger-outline">
              Remove
            </Button>
            <Button variant="danger" data-testid="uikit-btn-danger">
              Delete account data
            </Button>
            <Button variant="outline" disabled={true}>
              Disabled
            </Button>
            <IconButton aria-label="Close sample" data-testid="uikit-icon-btn">
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </IconButton>
          </div>

          <div className="sx-uikit-action-row">
            <Switch
              checked={soundsOn}
              onCheckedChange={setSoundsOn}
              label="Sounds"
              data-testid="uikit-switch-off"
            />
            <Switch
              checked={semaOn}
              onCheckedChange={setSemaOn}
              label="Sema companion"
              data-testid="uikit-switch-on"
            />
          </div>

          <div className="sx-uikit-input-row">
            <label className="sx-uikit-field-label" htmlFor="uikit-link-input">
              Course link
            </label>
            <TextInput
              id="uikit-link-input"
              type="url"
              placeholder="https://example.org/course.syntax"
              value={linkInput}
              onChange={e => setLinkInput(e.target.value)}
              data-testid="uikit-text-input"
            />
          </div>
        </div>
      </Island>

      <h2 className="sx-uikit-section-label">Dropdown menu (ui/menu)</h2>
      <Island data-testid="uikit-menu-section">
        <IslandHeader
          title="Shared menu shell"
          subtitle="14px radius, 1px border, 6px inset, 10px row corners, 44px phone rows, keyboard navigation, and viewport-bounded height."
        />
        <div className="sx-uikit-menu-demo">
          <div className="sx-uikit-menu-anchor">
            <Button
              ref={menuTriggerRef}
              variant="outline"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              data-testid="uikit-menu-trigger"
              onClick={() => setMenuOpen(prev => !prev)}
            >
              <SlidersHorizontal size={16} strokeWidth={2} aria-hidden="true" />
              <span>Order: {orderChoice}</span>
              <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />
            </Button>
            <MenuPanel
              open={menuOpen}
              onClose={() => setMenuOpen(false)}
              ariaLabel="Order options"
              align="start"
              anchorRef={menuTriggerRef}
              testId="uikit-menu-panel"
            >
              <MenuGroupLabel>Order</MenuGroupLabel>
              <MenuRadioItem
                checked={orderChoice === 'active'}
                onSelect={() => {
                  setOrderChoice('active')
                  setMenuOpen(false)
                }}
              >
                Active first
              </MenuRadioItem>
              <MenuRadioItem
                checked={orderChoice === 'recent'}
                onSelect={() => {
                  setOrderChoice('recent')
                  setMenuOpen(false)
                }}
              >
                Recently Opened
              </MenuRadioItem>
              <MenuRadioItem
                checked={orderChoice === 'name'}
                onSelect={() => {
                  setOrderChoice('name')
                  setMenuOpen(false)
                }}
              >
                Name
              </MenuRadioItem>
              <MenuSeparator />
              <MenuItem
                icon={<Settings size={16} strokeWidth={2} />}
                hint="G S"
                onSelect={() => setMenuOpen(false)}
              >
                Settings
              </MenuItem>
            </MenuPanel>
          </div>
        </div>
      </Island>

      <h2 className="sx-uikit-section-label">Course card and Lane (ui/card, ui/lane)</h2>
      <Island data-testid="uikit-lane-section">
        <IslandHeader
          title="Also in progress"
          subtitle="Sideways snapping Lane with gutter-aligned scroll padding, clipping-safe outline room, and shared 14px CourseCard covers."
          count={<CountMark value={DEMO_COURSES.length} label={`${DEMO_COURSES.length} courses`} />}
        />
        <div className="sx-uikit-lane-wrap">
          <Lane ariaLabel="Sample courses" testId="uikit-lane">
            {DEMO_COURSES.map(course => (
              <CourseCard
                key={course.id}
                course={course}
                meta={`${course.completedLessons} of ${course.totalLessons} lessons`}
                onClick={() => {}}
                testId={`uikit-card-${course.id}`}
              />
            ))}
          </Lane>
        </div>
      </Island>

      <h2 className="sx-uikit-section-label">Raised link (ui/key, PressFace)</h2>
      <Island data-testid="uikit-press-section">
        <IslandHeader
          title="Course tiles"
          subtitle="A tile lifts a little under the mouse, and tips toward your finger while held. A big card leans toward the mouse too. The side never moves."
        />
        <div className="sx-uikit-press-row">
          {DEMO_COURSES.slice(0, 3).map(course => (
            <PressFace
              key={course.id}
              href="#/dev/ui"
              className="sx-uikit-press"
              style={{ '--course-l': COURSE_HUE_LINE_COLORS[course.hue ?? 'blue'].light } as CSSProperties}
              onClick={event => event.preventDefault()}
            >
              <span className="sx-uikit-press-words">
                <PressName>{course.name}</PressName>
              </span>
            </PressFace>
          ))}
          <PressFace
            feel="lean"
            href="#/dev/ui"
            className="sx-uikit-press is-big"
            style={{ '--course-l': COURSE_HUE_LINE_COLORS.emerald.light } as CSSProperties}
            onClick={event => event.preventDefault()}
          >
            <span className="sx-uikit-press-words">
              <PressName>A Big Card Leans</PressName>
            </span>
          </PressFace>
          <PressFace href="#/dev/ui" className="sx-uikit-press is-quiet" onClick={event => event.preventDefault()}>
            <span className="sx-uikit-press-words">
              <PressName>A Quiet Tile</PressName>
            </span>
          </PressFace>
        </div>
      </Island>

      <h2 className="sx-uikit-section-label">Course tile (ui/card, CourseTile)</h2>
      <Island data-testid="uikit-tile-section">
        <IslandHeader
          title="A course as a tile"
          subtitle="Under way, not started, finished, one that needs a connection, and the plus tile that ends a row. Home and the Library both draw these."
        />
        <ul className="sx-uikit-tile-row" role="list">
          {[DEMO_COURSES[0]!, DEMO_COURSES[2]!, DEMO_COURSES[3]!].map(course => (
            <li key={course.id}>
              <CourseTile
                course={course}
                href="#/dev/ui"
                onOpen={() => {}}
                line={course.completedLessons >= course.totalLessons ? 'Finished' : course.completedLessons > 0 ? `${course.completedLessons} of ${course.totalLessons} lessons` : `${course.totalLessons} lessons`}
                ariaLabel={course.name}
              />
            </li>
          ))}
          <li>
            <CourseTile course={DEMO_COURSES[4]!} onOpen={() => {}} line="Needs a connection" ariaLabel={`${DEMO_COURSES[4]!.name}. Needs a connection.`} />
          </li>
          <li>
            <PlusTile name="Make Your Own Course" line="With the AI you already use" href="#/dev/ui" onOpen={() => {}} />
          </li>
        </ul>
      </Island>

      <h2 className="sx-uikit-section-label">State block and loading (ui/state)</h2>
      <div className="sx-uikit-grid-2">
        <Island data-testid="uikit-state-section">
          <StateBlock
            art="search"
            title="No matches"
            description="Try a shorter word or add a new course from the catalog."
            primaryAction={{ label: 'Clear Search', onClick: () => {} }}
            secondaryAction={{ label: 'Browse catalog', onClick: () => {}, variant: 'outline' }}
            compact={true}
            testId="uikit-state-block"
          />
        </Island>

        <Island data-testid="uikit-loading-section">
          <IslandHeader
            title="Loading skeleton"
            subtitle="Shared opacity-only placeholder that pauses off screen and stops under reduced motion."
          />
          <div className="sx-uikit-loading-stack">
            <LoadingBlock height={88} label="Loading course lead" testId="uikit-loading-block" />
            <LoadingBlock height={20} width="65%" label="Loading title" />
            <LoadingBlock height={16} width="45%" label="Loading subtitle" />
          </div>
        </Island>
      </div>

      <h2 className="sx-uikit-section-label">Sheet and ConfirmDialog (ui/sheet, ui/dialog)</h2>
      <Island data-testid="uikit-overlays-section">
        <IslandHeader
          title="Shared overlays"
          subtitle="Shared backdrop token, 44px close button, and portaled focus ring across Sheet and ConfirmDialog."
        />
        <div className="sx-uikit-action-row" style={{ marginTop: 16 }}>
          <Button
            variant="outline"
            data-testid="uikit-open-sheet"
            onClick={() => setSheetOpen(true)}
          >
            Open Sheet
          </Button>
          <Button
            variant="danger-outline"
            data-testid="uikit-open-dialog"
            onClick={() => setDialogOpen(true)}
          >
            Open ConfirmDialog
          </Button>
        </div>
      </Island>

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Import from a link"
        description="Paste a course link to check it before adding."
        testId="uikit-demo-sheet"
      >
        <TextInput
          type="url"
          placeholder="https://example.org/course.syntax"
          aria-label="Course link"
        />
        <div className="sx-uikit-action-row">
          <Button variant="primary" onClick={() => setSheetOpen(false)}>
            Check link
          </Button>
          <Button variant="quiet" onClick={() => setSheetOpen(false)}>
            Cancel
          </Button>
        </div>
      </Sheet>

      <ConfirmDialog
        open={dialogOpen}
        title="Remove course?"
        body="This removes the course from this device. Your saved progress stays on your account."
        confirmLabel="Remove"
        confirmTone="danger"
        onConfirm={() => setDialogOpen(false)}
        onCancel={() => setDialogOpen(false)}
        testId="uikit-demo-dialog"
      />

      <h2 className="sx-uikit-section-label">Lesson sounds</h2>
      <Island data-testid="uikit-sounds">
        <IslandHeader
          title="Lesson sounds"
          subtitle="A tick, a right answer, a gentle miss, a rising streak, a finished lesson, a card flip, and a key press."
        />
        <div className="sx-uikit-action-row">
          <Button variant="outline" data-testid="uikit-sound-select" onClick={() => playSound('select')}>
            Select
          </Button>
          <Button variant="outline" data-testid="uikit-sound-correct" onClick={() => playSound('correct')}>
            Correct
          </Button>
          <Button variant="outline" data-testid="uikit-sound-wrong" onClick={() => playSound('wrong')}>
            Wrong
          </Button>
          <Button
            variant="outline"
            data-testid="uikit-sound-progress"
            onClick={() => {
              playSound('progress', { step: progressStep })
              setProgressStep(step => (step >= 5 ? 1 : step + 1))
            }}
          >
            Progress {progressStep}
          </Button>
          <Button variant="outline" data-testid="uikit-sound-finish" onClick={() => playSound('finish')}>
            Finish
          </Button>
          <Button variant="outline" data-testid="uikit-sound-flip" onClick={() => playSound('flip')}>
            Flip
          </Button>
          <Button variant="outline" data-testid="uikit-sound-press" onClick={() => playSound('press')}>
            Press
          </Button>
        </div>
      </Island>

      <h2 className="sx-uikit-section-label">Switch row</h2>
      <Island data-testid="uikit-switch-rows">
        <IslandHeader
          title="Switch row"
          subtitle="Segmented control with a sliding pill."
        />
        <div className="sx-uikit-switches">
          <CapsuleControl
            choices={YEAR_CHOICES}
            value={yearChoice}
            onChange={setYearChoice}
            ariaLabel="Calendar year"
            testId="uikit-switch-year"
          />
          <CapsuleControl
            choices={PERIOD_CHOICES}
            value={periodChoice}
            onChange={setPeriodChoice}
            ariaLabel="Chart period"
            testId="uikit-switch-period"
          />
          <CapsuleControl
            choices={THEME_CHOICES}
            value={colorMode}
            onChange={onChangeColorMode}
            ariaLabel="Theme"
            testId="uikit-switch-theme"
          />
        </div>
        <div className="sx-uikit-switches" data-testid="uikit-switch-sizes">
          {(['small', 'regular', 'large'] as const).map(size => (
            <CapsuleControl
              key={size}
              choices={PERIOD_CHOICES}
              value={periodChoice}
              onChange={setPeriodChoice}
              ariaLabel={`Chart period, ${size}`}
              size={size}
              testId={`uikit-switch-size-${size}`}
            />
          ))}
        </div>
        <div className="sx-uikit-switch-narrow" style={{ maxWidth: 300 }}>
          <CapsuleControl
            choices={SUBJECT_CHOICES}
            value={subjectChoice}
            onChange={setSubjectChoice}
            ariaLabel="Subject"
            testId="uikit-switch-overflow"
          />
        </div>
      </Island>
    </section>
  )
}
