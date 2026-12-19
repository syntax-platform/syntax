import { useEffect } from 'react'
import { Sheet } from '../ui/sheet'
import { CHANGES } from './changes'
import { closeWhatsNew, openWhatsNew, useWhatsNewOpen, whatsNewIsDue } from './whatsNewState'
import './whatsNew.css'

export const OPEN_AFTER_MS = 1200

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/**
 * What's New: Syntax's changelog in a sheet. It opens by itself once after an update (when `mayOpenNow`,
 * so never over a lesson or the welcome), and again from the menu whenever the learner asks.
 */
export function WhatsNew({ mayOpenNow }: { mayOpenNow: boolean }) {
  const open = useWhatsNewOpen()

  // It waits for Home to settle first, so it never lands on top of the page as it arrives.
  useEffect(() => {
    if (!mayOpenNow) return
    const timer = window.setTimeout(() => {
      if (whatsNewIsDue()) openWhatsNew('update')
    }, OPEN_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [mayOpenNow])

  return (
    <Sheet open={open} onClose={closeWhatsNew} title="What's New" testId="whats-new">
      <ol className="sx-whats-new" data-testid="whats-new-list">
        {CHANGES.map((change, index) => (
          <li key={change.id} className="sx-whats-new-entry" data-latest={index === 0 || undefined}>
            <p className="sx-whats-new-date">
              <time dateTime={change.date}>{DAY.format(new Date(change.date))}</time>
              {index === 0 && <span className="sx-whats-new-badge">Latest</span>}
            </p>
            <h3 className="sx-whats-new-title">{change.title}</h3>
            <ul className="sx-whats-new-points">
              {change.points.map(point => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </Sheet>
  )
}
