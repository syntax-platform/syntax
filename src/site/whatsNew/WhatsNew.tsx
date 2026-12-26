import { memo, useEffect, useState, type MouseEvent } from 'react'
import { useLocation } from 'wouter'
import { getSiteAccount } from '../account'
import { logInfo } from '../core/log'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { readPile } from '../ui/sheet/pile'
import { nameOf, type Change } from './changes'
import { UpdateBanner, UpdateMeta, UpdateParts, UpdateRow } from './Update'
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
export const WhatsNew = memo(function WhatsNew({ mayOpenNow }: { mayOpenNow: boolean }) {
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
          <SeeAll onGo={close} />
          <Key size="small" width="words" data-testid="whats-new-close" onClick={close}>
            Close
          </Key>
        </>
      }
    >
      {headline && (
        <div className="sx-whats-new" data-testid="whats-new-list">
          <article data-testid="whats-new-headline">
            <UpdateMeta change={headline} day />
            <h2 className="sx-news-name">{nameOf(headline)}</h2>
            {headline.intro && <p className="sx-news-intro">{headline.intro}</p>}
            {!others.length && <UpdateParts change={headline} onGo={close} />}
          </article>
          {others.length > 0 && (
            <section>
              <h3 className="sx-news-also">{others.length} More Since Your Last Visit</h3>
              <ul className="sx-deck">
                {others.slice(0, ROWS).map(change => <UpdateRow key={change.id} change={change} onGo={close} />)}
              </ul>
            </section>
          )}
        </div>
      )}
    </Sheet>
  )
})

function SeeAll({ onGo }: { onGo: () => void }) {
  const [, navigate] = useLocation()
  // The browser's own way there would be stopped by the pop-up, which takes its step out of the history as it closes.
  const seeAll = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate('/whats-new')
    onGo()
  }
  return (
    <Key size="small" width="words" tone="quiet" href="/whats-new" data-testid="whats-new-all" onClick={seeAll}>
      See All Updates
    </Key>
  )
}
