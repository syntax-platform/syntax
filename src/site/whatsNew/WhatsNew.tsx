import { useEffect, useState, type MouseEvent } from 'react'
import { getSiteAccount } from '../account'
import { logInfo } from '../core/log'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { readPile } from '../ui/sheet/pile'
import type { Change } from './changes'
import { labelOf } from './banner/choose'
import { dayName, UpdateBanner, UpdateBrief, UpdateParts } from './Update'
import { markWhatsNewSeen, unseenChanges, useSeenOnScreen } from './whatsNewState'
import './whatsNew.css'

export const OPEN_AFTER_MS = 1200
const ROWS = 4

/** Nothing else is open, moving or being typed in, and the first screen has gone. */
const isClear = () =>
  !document.hidden &&
  !readPile().length &&
  document.documentElement.dataset.travel === undefined &&
  !document.querySelector('#boot, [aria-modal="true"], [role="menu"]') &&
  !document.activeElement?.matches('input, textarea, select, [contenteditable]')

/**
 * What's New: everything since the version someone last saw, in one pop-up that opens by itself, once. It waits for a
 * place where it may (`mayOpenNow`: Home and the Library, so never a lesson or the welcome) and for a quiet moment there.
 */
export function WhatsNew({ mayOpenNow, onNavigate }: { mayOpenNow: boolean; onNavigate: (path: string) => void }) {
  const [news, setNews] = useState<readonly Change[]>([])
  const [open, setOpen] = useState(false)
  useSeenOnScreen(open)

  useEffect(() => {
    if (!mayOpenNow) return
    let timer: number | undefined
    const look = () => {
      const unseen = unseenChanges(getSiteAccount()?.createdAt)
      if (!unseen.length) return
      if (!isClear()) {
        timer = window.setTimeout(look, OPEN_AFTER_MS)
        return
      }
      logInfo('whats-new', 'whats_new.opened', "Opened What's New.", { updates: unseen.length })
      setNews(unseen)
      setOpen(true)
    }
    timer = window.setTimeout(look, OPEN_AFTER_MS)
    return () => {
      window.clearTimeout(timer)
      setOpen(false)
    }
  }, [mayOpenNow])

  const close = () => {
    markWhatsNewSeen()
    setOpen(false)
  }

  // The browser's own way there would be stopped by the pop-up, which takes its step out of the history as it closes.
  const seeAll = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate('/whats-new')
    close()
  }

  const headline = news.find(change => change.picture) ?? news[0]
  const others = news.filter(change => change !== headline)
  return (
    <Sheet
      open={open}
      onClose={close}
      title="What's New"
      testId="whats-new"
      width="reading"
      art={headline && <UpdateBanner change={headline} large titled />}
      footer={
        <>
          <Key size="small" width="words" tone="quiet" href="/whats-new" data-testid="whats-new-all" onClick={seeAll}>
            See All Updates
          </Key>
          <Key size="small" width="words" data-testid="whats-new-close" onClick={close}>
            Close
          </Key>
        </>
      }
    >
      {headline && (
        <div className="sx-whats-new" data-testid="whats-new-list">
          <article data-testid="whats-new-headline">
            <p className="sx-news-meta"><time dateTime={headline.date}>{dayName(headline.date)}</time></p>
            {labelOf(headline) && <p className="sx-news-version" data-testid="whats-new-version">{labelOf(headline)}</p>}
            <h2 className="sx-news-name">{headline.name}</h2>
            {headline.intro && <p className="sx-news-intro">{headline.intro}</p>}
            <UpdateParts change={headline} onGo={close} />
          </article>
          {others.length > 0 && (
            <section>
              <h3 className="sx-news-also">Also Since Your Last Visit</h3>
              <ul className="sx-news-briefs">
                {others.slice(0, ROWS).map(change => <UpdateBrief key={change.id} change={change} onGo={close} />)}
              </ul>
              {others.length > ROWS && <p className="sx-news-rest">And {others.length - ROWS} more in all updates.</p>}
            </section>
          )}
        </div>
      )}
    </Sheet>
  )
}
