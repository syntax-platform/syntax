import { useEffect, useState, type MouseEvent } from 'react'
import { getSiteAccount } from '../account'
import { logInfo } from '../core/log'
import { getShape, shapeHere, type Sculpted } from '../pixelCards/sculpture'
import { drawFirst } from '../pixelCards/stills'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { readPile } from '../ui/sheet/pile'
import type { Change } from './changes'
import { shortLabelOf } from './banner/choose'
import { UpdateBanner, UpdateLine, UpdateTold } from './Update'
import { markWhatsNewSeen, unseenChanges, useSeenOnScreen } from './whatsNewState'
import './whatsNew.css'

export const OPEN_AFTER_MS = 1200
/** How many earlier ones it lists. The page has them all. */
const ROWS = 4
/** It opens without its pictures only if they take longer than this, as on a very slow line. */
const PICTURES_MS = 4000

const IN_TEST = import.meta.env.MODE === 'test'

/** Nothing else is open, moving or being typed in, and the first screen has gone. */
const isClear = () =>
  !document.hidden &&
  !readPile().length &&
  document.documentElement.dataset.travel === undefined &&
  !document.querySelector('#boot, [aria-modal="true"], [role="menu"]') &&
  !document.activeElement?.matches('input, textarea, select, [contenteditable]')

/** Gets the pictures of these updates and draws them, so that it never opens on empty ones. */
async function drawPictures(news: readonly Change[]): Promise<void> {
  const arts = news.flatMap(({ changes }) => changes.flatMap(({ title, art }) => (art ? [{ id: title, hue: art.on, art: `sculpted:${art.shape}` as Sculpted }] : [])))
  await Promise.allSettled(arts.map(({ art }) => getShape(art)))
  await drawFirst(arts.filter(({ art }) => shapeHere(art)))
}

/** The newest that someone can see something of. */
const headlineOf = (news: readonly Change[]) => news.find(change => change.changes.length) ?? news[0]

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
    const unseen = unseenChanges(getSiteAccount()?.createdAt)
    if (!unseen.length) return
    const asked = Date.now()
    const headline = headlineOf(unseen)!
    let drawn = IN_TEST
    if (!IN_TEST) void drawPictures([headline]).then(() => {
      drawn = true
      return drawPictures(unseen.filter(change => change !== headline).slice(0, ROWS))
    })
    const look = () => {
      if (!isClear() || (!drawn && Date.now() - asked < PICTURES_MS)) {
        timer = window.setTimeout(look, isClear() ? 200 : OPEN_AFTER_MS)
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

  const headline = headlineOf(news)
  const others = news.filter(change => change !== headline)
  return (
    <Sheet
      open={open}
      onClose={close}
      title={headline ? `What's New in ${shortLabelOf(headline) || 'Syntax'}` : "What's New"}
      testId="whats-new"
      width="reading"
      bare
      footer={
        <>
          <Key size="small" width="words" tone="quiet" href="/whats-new" data-testid="whats-new-all" onClick={seeAll}>
            Older Updates
          </Key>
          <Key size="small" width="words" data-testid="whats-new-close" onClick={close}>
            Close
          </Key>
        </>
      }
    >
      {headline && (
        <div className="sx-whats-new" data-testid="whats-new-list">
          <div className="sx-whats-new-place" data-pictured={headline.picture ? '' : undefined}><UpdateBanner change={headline} large numbered /></div>
          <article data-testid="whats-new-headline">
            <UpdateTold change={headline} onGo={close} />
            {others.length > 0 && (
              <section className="sx-news-missed">
                <h3>You Also Missed</h3>
                <ul>{others.slice(0, ROWS).map(change => <UpdateLine key={change.id} change={change} onGo={close} />)}</ul>
                {others.length > ROWS && <p>And {others.length - ROWS} more in Older Updates.</p>}
              </section>
            )}
          </article>
        </div>
      )}
    </Sheet>
  )
}
