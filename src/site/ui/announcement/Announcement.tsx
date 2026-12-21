import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { IconButton } from '../action'
import './announcement.css'

/** One calm card at the top of a page: a title, a few words, and a cross that dismisses it. Part of the page, never over it. */
export function Announcement({ title, children, onClose, testId }: { title: string; children: ReactNode; onClose: () => void; testId?: string }) {
  return (
    <section className="sx-announcement" aria-label={title} data-testid={testId}>
      <div className="sx-announcement-words">
        <h2 className="sx-announcement-title">{title}</h2>
        <div className="sx-announcement-body">{children}</div>
      </div>
      <IconButton aria-label={`Dismiss ${title}`} className="sx-announcement-close" onClick={onClose}>
        <X size={18} strokeWidth={2} aria-hidden="true" />
      </IconButton>
    </section>
  )
}
