import type { CSSProperties, ReactNode } from 'react'
import { ArrowLeft, Keyboard, Lightbulb, PencilLine, PenLine, SquareFunction, X } from 'lucide-react'
import type { LessonReading } from '@syntax-platform/course'
import { useTip } from '../../ui/tip/useTip'
import type { Working } from '../../settings/settingsModel'
import { Steps } from './Steps'

export interface LessonBarProps {
  reading: LessonReading
  /** The page that is looked at again, while the lesson waits at another. */
  seen?: string | undefined
  closeHref: string
  onClose: () => void
  /** To the page before, at the head of the pages. Null where there is none: its place is kept. */
  back: ((quietly: boolean) => void) | null
  /** Null when the page has no hint. The button is then not drawn, and the rest close up. */
  hint: { open: boolean; onToggle: () => void } | null
  /** Null in a course without problems, and where the bar is too narrow for it: it is a row of the menu there. */
  formulas: { open: boolean; onOpen: () => void } | null
  /** Opens the paper and closes it. Null where nothing is worked on paper, and until Draw Mode is on. */
  draw?: { open: boolean; onToggle: () => void } | null
  /** A question worked out in full: how it is worked out now. The button shows the other way, and turns to it. */
  solve?: { way: Working; onTurn: () => void } | null
  menu: ReactNode
}

export function LessonBar({ reading, seen, closeHref, onClose, back, hint, formulas, draw, solve, menu }: LessonBarProps) {
  const { onTip, tip } = useTip({ below: true })
  return (
    <header className="sx-lesson-bar" data-tools={formulas || draw ? 'many' : undefined}>
      <div className="sx-lesson-side">
        <a
          href={closeHref}
          className="sx-key-tool"
          aria-label="Leave Lesson"
          data-testid="lesson-leave"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onClose()
          }}
        >
          <span><X strokeWidth={2.4} aria-hidden="true" /></span>
        </a>
      </div>
      <div className="sx-lesson-way" data-stages={reading.steps[0]?.stage ? '' : undefined} style={{ '--pages': reading.count } as CSSProperties}>
        <span className="sx-lesson-back">
          {back ? (
            <button type="button" aria-label="Back" title="Back" data-testid="lesson-back" onClick={event => back(event.detail === 0)}>
              <ArrowLeft strokeWidth={2.6} aria-hidden="true" />
            </button>
          ) : null}
        </span>
        <Steps reading={reading} seen={seen} />
      </div>
      <div className="sx-lesson-side is-end">
        {hint ? (
          <button type="button" className="sx-key-tool" aria-label="Hint" aria-pressed={hint.open} data-testid="lesson-hint" onClick={hint.onToggle}>
            <span><Lightbulb strokeWidth={2.2} aria-hidden="true" /><span className="sx-lesson-word">Hint</span></span>
          </button>
        ) : null}
        {formulas ? (
          <button type="button" className="sx-key-tool" aria-label="Formulas" title="Formulas (F)" aria-haspopup="dialog" aria-expanded={formulas.open} data-testid="lesson-formulas" onClick={formulas.onOpen}>
            <span><SquareFunction strokeWidth={2.2} aria-hidden="true" /><span className="sx-lesson-word">Formulas</span></span>
          </button>
        ) : null}
        {draw ? (
          <button type="button" className="sx-key-tool" aria-label="Draw" aria-pressed={draw.open} data-testid="lesson-draw" onClick={draw.onToggle}>
            <span><PencilLine strokeWidth={2.2} aria-hidden="true" /><span className="sx-lesson-word">Draw</span></span>
          </button>
        ) : null}
        {solve ? (
          <span className="sx-lesson-solve" {...onTip}>
            <button type="button" className="sx-key-tool" aria-label={solve.way === 'paper' ? 'Solve Digitally' : 'Solve on Paper'} data-testid="solution-switch" onClick={solve.onTurn}>
              <span>{solve.way === 'paper' ? <Keyboard strokeWidth={2.2} aria-hidden="true" /> : <PenLine strokeWidth={2.2} aria-hidden="true" />}</span>
            </button>
            {tip}
          </span>
        ) : null}
        {menu}
      </div>
    </header>
  )
}
