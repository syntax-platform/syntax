import { useState } from 'react'
import { BadgeCheck } from 'lucide-react'

/** The check beside a school or a teacher. Pressed, it says in words what it means, so touch has it too. */
export function OfficialMark({ words, testId }: { words: string; testId?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <span className="sx-official">
      <button
        type="button"
        className="sx-official-mark"
        title={words}
        aria-label={words}
        aria-expanded={open}
        data-testid={testId}
        onClick={() => setOpen(on => !on)}
        onBlur={() => setOpen(false)}
      >
        <BadgeCheck size={18} strokeWidth={2} aria-hidden="true" />
      </button>
      {open && <span className="sx-official-words" role="status">{words}</span>}
    </span>
  )
}
