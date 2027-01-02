// A note about one part of a program, opened under the line it is about. The reader and the editor both use it.
import { useEffect, useRef, type ReactNode, type Ref } from 'react'
import { ArrowRightLeft, Undo2 } from 'lucide-react'
import type { CodeNote } from '@syntax-platform/course/parts/core/code'
import { Rich } from '../core/Rich'
import { tellNote } from '../../robot/told'

export interface NoteCardProps {
  note: CodeNote
  /** The note's own change is in the code now. */
  changed?: boolean
  onChange?: () => void
  ref?: Ref<HTMLDivElement>
  children?: ReactNode
}

export function NoteCard({ note, changed = false, onChange, ref, children }: NoteCardProps) {
  const put = note.try?.put ?? ''
  const says = useRef<HTMLParagraphElement>(null)
  // A copy that is only measured, or waits under the page, says nothing.
  useEffect(() => (says.current?.closest('[aria-hidden="true"], [inert], [data-stand=ready]') ? undefined : tellNote(note.say)), [note.say])
  return (
    <div ref={ref} className="sx-code-note" data-testid="code-note">
      <p ref={says} className="sx-code-say"><Rich text={note.say} /></p>
      {note.try && onChange ? (
        <div className="sx-code-try">
          <button type="button" className="sx-code-swap" aria-pressed={changed} data-testid="code-try" onClick={onChange}>
            {changed ? <Undo2 aria-hidden="true" /> : <ArrowRightLeft aria-hidden="true" />}
            {changed ? 'Put It Back' : put.trim() ? <>Try <code>{put.trim().split('\n')[0]}</code></> : 'Try Without It'}
          </button>
          {changed ? <p className="sx-code-see"><Rich text={note.try.see} /></p> : null}
        </div>
      ) : null}
      {children}
    </div>
  )
}
