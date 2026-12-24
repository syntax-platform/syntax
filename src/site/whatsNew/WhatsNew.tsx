import { useEffect } from 'react'
import { getChannel } from '../core/channel'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { readPile, watchPile } from '../ui/sheet/pile'
import { changesForChannel, latestStoryForChannel, type Change } from './changes'
import { UpdateDate, UpdateParts, UpdatePicture } from './Update'
import { closeWhatsNew, openWhatsNew, useWhatsNewOpen, whatsNewIsDue } from './whatsNewState'
import './whatsNew.css'

export const OPEN_AFTER_MS = 1200

const INTRO_OVERLAY = '[role="dialog"][aria-label="Welcome to Syntax"]'

/**
 * What's New: the latest update with something to show, in a pop-up, with every update one press away on the What's New page. It opens by
 * itself once after an update (when `mayOpenNow`, so never over a lesson, welcome, or the intro overlay).
 */
export function WhatsNew({ mayOpenNow }: { mayOpenNow: boolean }) {
  const open = useWhatsNewOpen()

  // Wait for the screen (and any welcome intro overlay) to finish before opening.
  useEffect(() => {
    if (!mayOpenNow) return
    let timer: number | undefined
    let observer: MutationObserver | undefined
    let stopWaiting: (() => void) | undefined

    // It opens by itself, so it waits until nothing else is open.
    const openWhenClear = () => {
      stopWaiting?.()
      stopWaiting = undefined
      if (readPile().length) stopWaiting = watchPile(() => { if (!readPile().length) openWhenClear() })
      else if (document.documentElement.dataset.travel !== undefined) {
        timer = window.setTimeout(openWhenClear, 80)
      } else if (!document.querySelector(INTRO_OVERLAY) && whatsNewIsDue()) openWhatsNew('update')
    }

    const schedule = () => {
      if (timer !== undefined) return
      timer = window.setTimeout(openWhenClear, OPEN_AFTER_MS)
    }

    if (!document.querySelector(INTRO_OVERLAY)) {
      schedule()
    } else if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(() => {
        if (!document.querySelector(INTRO_OVERLAY)) {
          observer?.disconnect()
          observer = undefined
          schedule()
        }
      })
      observer.observe(document.body, { childList: true })
    }

    return () => {
      observer?.disconnect()
      stopWaiting?.()
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [mayOpenNow])

  const visible = changesForChannel(getChannel())
  const latest = latestStoryForChannel(getChannel()) ?? visible[0]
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
            <Key size="small" width="words" tone="quiet" href="/whats-new" data-testid="whats-new-all" onClick={closeWhatsNew}>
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
        {latest && <Update change={latest} />}
      </div>
    </Sheet>
  )
}

function Update({ change }: { change: Change }) {
  return (
    <article className="sx-whats-new-update" data-testid="whats-new-update">
      <UpdatePicture change={change} />
      <div className="sx-whats-new-words">
        <UpdateDate change={change} />
        {change.name && <h2>{change.name}</h2>}
        {change.intro && <p>{change.intro}</p>}
      </div>
      <UpdateParts change={change} onGo={closeWhatsNew} />
    </article>
  )
}
