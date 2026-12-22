import type { ReactNode } from 'react'
import { Lightbulb } from 'lucide-react'
import type { LessonReading } from '@syntax-platform/course'
import { BackDrawing } from '../../shell/BackArrow'
import { Steps } from './Steps'

export interface LessonBarProps {
  reading: LessonReading
  closeHref: string
  onClose: () => void
  /** Null when the page has no hint. The button is then not drawn, and the rest close up. */
  hint: { open: boolean; onToggle: () => void } | null
  menu: ReactNode
}

export function LessonBar({ reading, closeHref, onClose, hint, menu }: LessonBarProps) {
  return (
    <header className="sx-lesson-bar">
      <div className="sx-lesson-side">
        <a
          href={closeHref}
          className="sx-key-tool sx-back"
          aria-label="Back"
          data-testid="remake-back-course"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onClose()
          }}
        >
          <span><BackDrawing /></span>
        </a>
      </div>
      <Steps reading={reading} />
      <div className="sx-lesson-side is-end">
        {hint ? (
          <button type="button" className="sx-key-tool" aria-label="Hint" aria-pressed={hint.open} data-testid="lesson-hint" onClick={hint.onToggle}>
            <span><Lightbulb strokeWidth={2.2} aria-hidden="true" /><span className="sx-lesson-word">Hint</span></span>
          </button>
        ) : null}
        {menu}
      </div>
    </header>
  )
}
