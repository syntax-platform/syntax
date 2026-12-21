import { useEffect } from 'react'
import { getChannel } from '../core/channel'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { changesForChannel, isBetaChange, type Change } from './changes'
import { UpdateParts, updateDay } from './Update'
import { closeWhatsNew, openWhatsNew, useWhatsNewOpen, whatsNewIsDue } from './whatsNewState'
import './whatsNew.css'

export const OPEN_AFTER_MS = 1200

/**
 * What's New: the latest update in a pop-up, with every update one press away on the What's New page. It opens by
 * itself once after an update (when `mayOpenNow`, so never over a lesson or the welcome).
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

  const visible = changesForChannel(getChannel())
  return (
    <Sheet
      open={open}
      onClose={closeWhatsNew}
      title="What's New"
      testId="whats-new"
      width="reading"
      footer={
        <>
          {visible.length > 1 && (
            <Key size="small" width="words" tone="quiet" href="#/whats-new" data-testid="whats-new-all" onClick={closeWhatsNew}>
              See All Updates
            </Key>
          )}
          <Key size="small" width="words" data-testid="whats-new-close" onClick={closeWhatsNew}>
            Close
          </Key>
        </>
      }
    >
      <div className="sx-whats-new" data-testid="whats-new-list">
        {visible.slice(0, 1).map(change => (
          <Update key={change.id} change={change} />
        ))}
      </div>
    </Sheet>
  )
}

function Update({ change }: { change: Change }) {
  return (
    <article className="sx-whats-new-update" data-testid="whats-new-update">
      <div className="sx-whats-new-meta">
        <time className="sx-whats-new-date" dateTime={change.date}>{updateDay(change)}</time>
        {change.version && <span className="sx-news-version" data-testid="whats-new-version">{change.version}</span>}
        {isBetaChange(change) && <span className="sx-news-beta-pill">Beta</span>}
      </div>
      {change.title && <h2 className="sx-news-card-title">{change.title}</h2>}
      {change.summary && <p className="sx-news-card-summary">{change.summary}</p>}
      <UpdateParts change={change} onGo={closeWhatsNew} />
    </article>
  )
}
