import { useEffect, useRef, useState } from 'react'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { usePrefersReducedMotion } from '../ui/useMedia'
import { CHANGES, type Change } from './changes'
import { closeWhatsNew, openWhatsNew, useWhatsNewOpen, whatsNewIsDue } from './whatsNewState'
import './whatsNew.css'

export const OPEN_AFTER_MS = 1200

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/**
 * What's New: Syntax's changelog in a pop-up, the latest update first and the older ones one press away. It opens by
 * itself once after an update (when `mayOpenNow`, so never over a lesson or the welcome), and again from the menu.
 */
export function WhatsNew({ mayOpenNow }: { mayOpenNow: boolean }) {
  const open = useWhatsNewOpen()
  const [showsAll, setShowsAll] = useState(false)
  const reducedMotion = usePrefersReducedMotion()
  const listRef = useRef<HTMLDivElement>(null)

  // It waits for Home to settle first, so it never lands on top of the page as it arrives.
  useEffect(() => {
    if (!mayOpenNow) return
    const timer = window.setTimeout(() => {
      if (whatsNewIsDue()) openWhatsNew('update')
    }, OPEN_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [mayOpenNow])

  // It always opens on the latest update.
  useEffect(() => {
    if (open) setShowsAll(false)
  }, [open])

  // The older updates arrive under the latest, so the sheet goes down to them.
  useEffect(() => {
    if (showsAll) listRef.current?.children[1]?.scrollIntoView?.({ behavior: reducedMotion ? 'auto' : 'smooth' })
  }, [showsAll, reducedMotion])

  return (
    <Sheet
      open={open}
      onClose={closeWhatsNew}
      title="What's New"
      testId="whats-new"
      width="reading"
      footer={
        <>
          {!showsAll && CHANGES.length > 1 && (
            <Key size="small" width="words" tone="quiet" data-testid="whats-new-all" onClick={() => setShowsAll(true)}>
              See All Updates
            </Key>
          )}
          <Key size="small" width="words" data-testid="whats-new-close" onClick={closeWhatsNew}>
            Close
          </Key>
        </>
      }
    >
      <div ref={listRef} className="sx-whats-new" data-testid="whats-new-list">
        {(showsAll ? CHANGES : CHANGES.slice(0, 1)).map(change => (
          <Update key={change.id} change={change} />
        ))}
      </div>
    </Sheet>
  )
}

function Update({ change }: { change: Change }) {
  return (
    <article className="sx-whats-new-update" data-testid="whats-new-update">
      <time className="sx-whats-new-date" dateTime={change.date}>{DAY.format(new Date(change.date))}</time>
      {change.parts.map(part => (
        <section key={part.title} className="sx-whats-new-part">
          <h3>{part.title}</h3>
          <ul>
            {part.points.map(point => (
              <li key={point.lead}>
                {point.to ? <a href={`#${point.to}`} onClick={closeWhatsNew}>{point.lead}</a> : <strong>{point.lead}</strong>} {point.text}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  )
}
