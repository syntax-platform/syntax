import { useId, useRef, useState } from 'react'
import { Keyboard, MoreHorizontal, PanelLeft, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { ConfirmDialog } from '../../ui/dialog'
import { MenuItem, MenuPanel } from '../../ui/menu'
import { Sheet } from '../../ui/sheet'
import { usePhone } from '../../ui/useMedia'
import type { Sides } from './fit'

const KEYS: readonly [string, string][] = [
  ['1 to 9', 'Pick an answer'],
  ['Arrow Keys', 'Move between the answers'],
  ['Enter', 'Check, or carry on'],
  ['Escape', 'Close what is open, then leave the lesson'],
]

/** Why Question on the Left changes nothing on the page that is open. */
const WHY_NOT: Record<Exclude<Sides, 'free'>, string> = {
  narrow: 'Needs a Wider Screen',
  code: 'Code Stays on the Left',
  already: 'Already on the Left',
  none: 'Not on This Page',
}

export interface LessonMenuProps {
  soundOn: boolean
  onSoundChange?: (next: boolean) => void
  questionLeft: boolean
  onQuestionLeftChange?: (next: boolean) => void
  /** Whether the page that is open can have its question on the left. */
  sides: Sides
  /** Nothing has been done yet, so there is nothing to start over. */
  fresh: boolean
  onStartOver: () => void
}

/** The three dots: what a learner needs now and then. Leaving is the Close button's job, not a row here. */
export function LessonMenu({ soundOn, onSoundChange, questionLeft, onQuestionLeftChange, sides, fresh, onStartOver }: LessonMenuProps) {
  const [open, setOpen] = useState<'menu' | 'restart' | 'keys' | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  /** What had the focus on the page when the menu was pressed, so that typing goes on there. */
  const from = useRef<HTMLElement | null>(null)
  const id = useId()
  // On one line beside the name of the row, on the smallest phone too.
  const whyNot = usePhone() ? 'Wide Screens' : sides === 'free' ? '' : WHY_NOT[sides]
  const desk = typeof matchMedia === 'function' && matchMedia('(min-width: 640px) and (hover: hover)').matches
  const close = (to: HTMLElement | null = null) => {
    setOpen(null)
    requestAnimationFrame(() => (to?.isConnected ? to : button.current)?.focus({ preventScroll: true }))
  }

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
        onClick={() => setOpen(open === 'menu' ? null : 'menu')}
      >
        <span><MoreHorizontal strokeWidth={2.6} aria-hidden="true" /></span>
      </button>
      <MenuPanel
        open={open === 'menu'}
        onClose={restoreFocus => (restoreFocus ? close() : setOpen(null))}
        id={id}
        ariaLabel="More"
        title="This Lesson"
        align="end"
        anchorRef={button}
        testId="lesson-menu-panel"
        className="sx-lesson-menu"
      >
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
        <MenuItem
          icon={<PanelLeft size={16} strokeWidth={2} />}
          hint={sides !== 'free' ? whyNot : questionLeft ? 'On' : 'Off'}
          disabled={sides !== 'free'}
          onSelect={() => {
            close(from.current)
            onQuestionLeftChange?.(!questionLeft)
          }}
          testId="lesson-menu-left"
        >
          Question on the Left
        </MenuItem>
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
          {KEYS.map(([name, does]) => (
            <div key={name}><dt>{name}</dt><dd>{does}</dd></div>
          ))}
        </dl>
      </Sheet>
    </div>
  )
}
