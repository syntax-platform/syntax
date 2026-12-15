import { AnimatePresence, m } from 'framer-motion'
import { ArrowRight, Check } from 'lucide-react'
import { logInfo } from '../core/log'
import { Key } from '../ui/key'
import { CONNECT_LEAD, CONNECT_TITLE, ConnectPanel } from './connect/ConnectPanel'
import { usePrefersReducedMotion } from './useMedia'

export const MAKE_TITLE = 'Make Your Own Lesson'
export const MAKE_LINE = 'Make a lesson in minutes, right here in Syntax.'

/** The pop-up's title and screen reader line for each page. Page 2 is the approved Connect pop-up, unchanged. */
export const CREATE_PAGE_TITLES = [MAKE_TITLE, CONNECT_TITLE] as const
export const CREATE_PAGE_LINES = [MAKE_LINE, CONNECT_LEAD] as const

/**
 * Create before an AI is connected: two pages.
 * 1. Make Your Own Lesson: a picture of a lesson being made that plays once and rests, one line, and Next.
 * 2. How to Connect Your AI: the approved Connect panel, exactly as it was before this pop-up had two pages.
 */
export function CreatePopup({ page, onPage, topic }: { page: 0 | 1; onPage: (next: 0 | 1) => void; topic: string }) {
  const reduced = usePrefersReducedMotion()
  const slide = reduced
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, x: page === 1 ? 40 : -40 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: page === 1 ? -40 : 40 },
        transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
      }
  const wanted = topic.trim()

  return (
    <div className="sx-cp" data-testid="create-popup" data-page={page + 1}>
      <AnimatePresence mode="wait" initial={false}>
        {page === 0 ? (
          <m.div key="make" className="sx-cp-page" data-testid="create-page-make" {...slide}>
            <MakingPicture />
            <p className="sx-cp-line">{MAKE_LINE}</p>
            {wanted && <p className="sx-cp-topic">Your lesson: {wanted}</p>}
            <div className="sx-cp-foot">
              <Key
                width="full"
                data-testid="create-next"
                onClick={() => {
                  logInfo('create', 'create.popup_next', 'Moved to How to Connect Your AI.')
                  onPage(1)
                }}
              >
                Next
                <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
              </Key>
            </div>
          </m.div>
        ) : (
          <m.div key="connect" className="sx-cp-connect" data-testid="create-page-connect" {...slide}>
            <ConnectPanel topic={topic} />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/**
 * A lesson being made. It plays forward once and rests on the finished lesson: three lines are written in, each gets a
 * check, then Publish rises and the card lifts. Write, Check and Publish light up in turn and stay lit.
 */
function MakingPicture() {
  return (
    <div className="sx-cp-picture" aria-hidden="true" data-testid="create-making-picture">
      <div className="sx-cp-sheet">
        <div className="sx-cp-sheet-top">
          <span className="sx-cp-dot" />
          <span className="sx-cp-title-bar" />
        </div>
        {[0, 1, 2].map(i => (
          <div key={i} className="sx-cp-row" style={{ ['--i' as string]: i }}>
            <span className="sx-cp-row-line" />
            <span className="sx-cp-row-check">
              <Check size={12} strokeWidth={3.2} />
            </span>
          </div>
        ))}
        <span className="sx-cp-publish">Publish</span>
      </div>
      <span className="sx-cp-cursor" />
      <div className="sx-cp-beats">
        <span>Write</span>
        <span>Check</span>
        <span>Publish</span>
      </div>
    </div>
  )
}
