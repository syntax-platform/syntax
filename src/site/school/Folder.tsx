import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

/** A heading that opens and closes what is under it, for what you seldom need. It starts closed. */
export function Folder({ title, testId, children }: { title: string; testId: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <section className="sx-folder" aria-label={title} data-testid={testId}>
      <button type="button" className="sx-folder-toggle" aria-expanded={open} data-testid={`${testId}-toggle`} onClick={() => setOpen(on => !on)}>
        {title}
        <ChevronDown size={18} strokeWidth={2} aria-hidden="true" />
      </button>
      {open && <div data-testid={`${testId}-list`}>{children}</div>}
    </section>
  )
}
