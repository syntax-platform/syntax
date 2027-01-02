import { memo, useEffect, useId, useRef, useState } from 'react'
import { Bot, Gauge, Keyboard, Lightbulb, ListOrdered, MoreHorizontal, PencilLine, PenLine, SquareFunction, RotateCcw, SquarePen, Volume2, VolumeX } from 'lucide-react'
import { ConfirmDialog } from '../../ui/dialog'
import { MenuItem, MenuPanel } from '../../ui/menu'
import { Sheet } from '../../ui/sheet'
import type { Sides } from './fit'
import { useVoiceHere } from '../robot/voiceHere'
import { nextPace, type FullPrefs, type Pace, type QuestionSide, type Working } from '../../settings/settingsModel'
import { SideChoice } from './SideChoice'

const KEYS: readonly [string, string][] = [
  ['1 to 9', 'Pick an answer'],
  ['Arrow Keys', 'Move between the answers'],
  ['Enter', 'Check, or carry on'],
  ['Escape', 'Close what is open, then leave the lesson'],
]

/** One press goes to the next. Where there is no voice it is only here or away. */
const ROBOT = { talks: { name: 'Talks', next: 'quiet' }, quiet: { name: 'Quiet', next: 'away' }, away: { name: 'Away', next: 'talks' } } as const
const MUTE_ROBOT = { talks: { name: 'Here', next: 'away' }, quiet: { name: 'Here', next: 'away' }, away: { name: 'Away', next: 'talks' } } as const

export interface LessonMenuProps {
  soundOn: boolean
  onSoundChange?: (next: boolean) => void
  questionSide: QuestionSide
  onQuestionSideChange?: (next: QuestionSide) => void
  /** What the page that is open can do with its question. It is worked out only when the menu opens. */
  askSides: () => Sides
  /** How a question worked out in full is worked out now, and whether every one opens so. */
  working?: { way: Working; always: boolean; onChange: (always: boolean) => void } | null
  /** On a phone the other way to work it out is a row here: its bar has no room for a key. */
  solve?: { way: Working; onTurn: () => void } | null
  /** What a whole question has beside it, or null where there is no room for paper. */
  full?: { prefs: FullPrefs; onChange: (patch: Partial<FullPrefs>) => void } | null
  /** The Hint button of the bar, on or off. */
  hints?: { on: boolean; onToggle: () => void } | null
  /** The robot that stands in the lesson. */
  robot?: { is: FullPrefs['robot']; onChange: (next: FullPrefs['robot']) => void } | null
  /** How fast it speaks. On a phone that is a row here: its keys have no room for it. */
  pace?: { is: Pace; onChange: (next: Pace) => void } | null
  /** Nothing has been done yet, so there is nothing to start over. */
  fresh: boolean
  /** In a course that has a formula sheet: F opens it, and so does a row here where the bar has no room for its key. */
  formulas?: { row: boolean; onOpen: () => void } | null
  onStartOver: () => void
}

/** The three dots: what a learner needs now and then. Leaving is the Close button's job, not a row here. */
export const LessonMenu = memo(function LessonMenu({ soundOn, onSoundChange, questionSide, onQuestionSideChange, askSides, working, solve, full, robot, pace, hints, fresh, formulas, onStartOver }: LessonMenuProps) {
  const hasVoice = useVoiceHere(), ways = hasVoice ? ROBOT : MUTE_ROBOT
  const [open, setOpen] = useState<'menu' | 'restart' | 'keys' | null>(null)
  const [sides, setSides] = useState<Sides>('none')
  const button = useRef<HTMLButtonElement>(null)
  /** What had the focus on the page when the menu was pressed, so that typing goes on there. */
  const from = useRef<HTMLElement | null>(null)
  const id = useId()
  const desk = typeof matchMedia === 'function' && matchMedia('(min-width: 640px) and (hover: hover)').matches
  const close = (to: HTMLElement | null = null) => {
    setOpen(null)
    requestAnimationFrame(() => (to?.isConnected ? to : button.current)?.focus({ preventScroll: true }))
  }

  const ask = useRef(askSides)
  ask.current = askSides
  useEffect(() => {
    if (open !== 'menu') return
    const again = () => setSides(ask.current())
    window.addEventListener('resize', again)
    return () => window.removeEventListener('resize', again)
  }, [open])

  return (
    <div className="sx-lesson-more">
      <button
        ref={button}
        type="button"
        className="sx-key-tool"
        aria-label="More"
        title="More"
        aria-haspopup="menu"
        aria-expanded={open === 'menu'}
        aria-controls={open === 'menu' ? id : undefined}
        data-testid="lesson-menu"
        onPointerDown={() => {
          const now = document.activeElement
          if (open !== 'menu') from.current = now instanceof HTMLElement && now.closest('.sx-lesson-page') ? now : null
        }}
        onKeyDown={() => { from.current = null }}
        onClick={() => {
          if (open !== 'menu') setSides(askSides())
          setOpen(open === 'menu' ? null : 'menu')
        }}
      >
        <span><MoreHorizontal strokeWidth={2.6} aria-hidden="true" /></span>
      </button>
      <MenuPanel
        open={open === 'menu'}
        onClose={restoreFocus => (restoreFocus ? close(from.current) : setOpen(null))}
        id={id}
        ariaLabel="More"
        title="This Lesson"
        align="end"
        anchorRef={button}
        testId="lesson-menu-panel"
        className="sx-lesson-menu"
      >
        {formulas?.row ? (
          <MenuItem icon={<SquareFunction size={16} strokeWidth={2} />} onSelect={() => { setOpen(null); formulas.onOpen() }} testId="lesson-menu-formulas">
            Formulas
          </MenuItem>
        ) : null}
        <MenuItem
          icon={soundOn ? <Volume2 size={16} strokeWidth={2} /> : <VolumeX size={16} strokeWidth={2} />}
          hint={soundOn ? 'On' : 'Off'}
          onSelect={() => {
            close()
            onSoundChange?.(!soundOn)
          }}
          testId="lesson-menu-sounds"
        >
          Sounds
        </MenuItem>
        {hints ? (
          <MenuItem icon={<Lightbulb size={16} strokeWidth={2} />} hint={hints.on ? 'On' : 'Off'} onSelect={() => { close(); hints.onToggle() }} testId="lesson-menu-hints">
            Show Hints
          </MenuItem>
        ) : null}
        {robot ? (
          <MenuItem icon={<Bot size={16} strokeWidth={2} />} hint={ways[robot.is].name} onSelect={() => { close(); robot.onChange(ways[robot.is].next) }} testId="lesson-menu-robot">
            Robot
          </MenuItem>
        ) : null}
        {pace && hasVoice ? (
          <MenuItem icon={<Gauge size={16} strokeWidth={2} />} hint={`${pace.is}×`} onSelect={() => pace.onChange(nextPace(pace.is))} testId="lesson-menu-pace">
            Voice Speed
          </MenuItem>
        ) : null}
        {solve ? (
          <MenuItem icon={solve.way === 'paper' ? <Keyboard size={16} strokeWidth={2} /> : <PenLine size={16} strokeWidth={2} />} onSelect={() => { close(from.current); solve.onTurn() }} testId="lesson-menu-solve">
            {solve.way === 'paper' ? 'Solve Digitally' : 'Solve on Paper'}
          </MenuItem>
        ) : null}
        {working ? (
          <MenuItem icon={<SquarePen size={16} strokeWidth={2} />} ticked={working.always} onSelect={() => { close(from.current); working.onChange(!working.always) }} testId="lesson-menu-working">
            {working.way === 'paper' ? 'Always Open on Paper' : 'Always Open Digitally'}
          </MenuItem>
        ) : null}
        {full ? (
          <>
            <MenuItem icon={<PencilLine size={16} strokeWidth={2} />} hint={full.prefs.drawMode ? 'On' : 'Off'} onSelect={() => { close(); full.onChange({ drawMode: !full.prefs.drawMode }) }} testId="lesson-menu-draw">
              Draw Mode
            </MenuItem>
            <MenuItem icon={<ListOrdered size={16} strokeWidth={2} />} hint={full.prefs.showPlan ? 'On' : 'Off'} onSelect={() => { close(); full.onChange({ showPlan: !full.prefs.showPlan }) }} testId="lesson-menu-plan">
              Show Plan
            </MenuItem>
          </>
        ) : null}
        <SideChoice side={questionSide} sides={sides} onChange={next => onQuestionSideChange?.(next)} />
        <MenuItem icon={<RotateCcw size={16} strokeWidth={2} />} disabled={fresh} onSelect={() => setOpen('restart')} testId="lesson-menu-restart">
          Start Over
        </MenuItem>
        {desk ? (
          <MenuItem icon={<Keyboard size={16} strokeWidth={2} />} onSelect={() => setOpen('keys')} testId="lesson-menu-keys">
            Keyboard Shortcuts
          </MenuItem>
        ) : null}
      </MenuPanel>
      <ConfirmDialog
        open={open === 'restart'}
        title="Start This Lesson Over?"
        body="Your answers here will be cleared. Finished lessons stay finished."
        confirmLabel="Start Over"
        cancelLabel="Keep Going"
        onConfirm={() => {
          setOpen(null)
          onStartOver()
        }}
        onCancel={() => close()}
        testId="lesson-restart"
      />
      <Sheet open={open === 'keys'} title="Keyboard Shortcuts" onClose={() => close()} testId="lesson-keys">
        <dl className="sx-lesson-keys">
          {[...KEYS, ...(formulas ? [['F', 'Formulas and plans'] as const] : [])].map(([name, does]) => (
            <div key={name}><dt>{name}</dt><dd>{does}</dd></div>
          ))}
        </dl>
      </Sheet>
    </div>
  )
})
