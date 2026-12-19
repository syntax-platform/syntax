import { AnimatePresence, m } from 'framer-motion'
import { ArrowRight, Check, ChevronRight } from 'lucide-react'
import { useAi } from '../ai/aiStore'
import { ConnectionsSection } from '../ai/ConnectionsSection'
import { logInfo } from '../core/log'
import { TextInput } from '../ui/action'
import { Key } from '../ui/key'
import { CONNECT_LEAD, CONNECT_TITLE, ConnectPanel } from './connect/ConnectPanel'
import type { CreatePage } from './createSheetState'
import { usePrefersReducedMotion } from './useMedia'

export const MAKE_TITLE = 'Make Your Own Lesson'
export const MAKE_LINE = 'Make a lesson in minutes, right here in Syntax.'
export const CONNECTED_TITLE = 'Connected AI'
export const CONNECTED_LINE = 'The AIs that can make and change your courses.'

/** The pop-up's title and screen reader line for each page. The Connect page is the approved Connect pop-up, unchanged. */
export const CREATE_PAGES: Record<CreatePage, { title: string; line: string; order: number }> = {
  make: { title: MAKE_TITLE, line: MAKE_LINE, order: 0 },
  connect: { title: CONNECT_TITLE, line: CONNECT_LEAD, order: 1 },
  connected: { title: CONNECTED_TITLE, line: CONNECTED_LINE, order: 2 },
}

/**
 * Create's pop-up, one page at a time.
 * 1. Make Your Own Lesson: a picture of a lesson being made that plays once and rests, one line, what it is about, and Next.
 * 2. How to Connect Your AI: the approved Connect panel, exactly as it was before this pop-up had pages.
 * 3. Connected AI: the AIs that can work in your courses. The activity button opens the pop-up here.
 */
export function CreatePopup({
  page,
  onPage,
  topic,
  onTopic,
}: {
  page: CreatePage
  onPage: (next: CreatePage) => void
  /** What the lesson is about: brought by the door that opened Create, or typed on the first page. */
  topic: string
  onTopic: (next: string) => void
}) {
  const reduced = usePrefersReducedMotion()
  const { connections } = useAi()
  const hasAi = connections.status === 'ready' && connections.list.length > 0
  // Later pages come in from the right, earlier ones from the left.
  const shift = CREATE_PAGES[page].order === 0 ? -40 : 40
  const slide = reduced
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, x: shift },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: -shift },
        transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
      }
  return (
    <div className="sx-make" data-testid="create-popup" data-page={CREATE_PAGES[page].order + 1}>
      <AnimatePresence mode="wait" initial={false}>
        {page === 'make' && (
          <m.form
            key="make"
            className="sx-make-page"
            data-testid="create-page-make"
            {...slide}
            onSubmit={event => {
              event.preventDefault()
              logInfo('create', 'create.popup_next', 'Moved to How to Connect Your AI.', { words: topic.trim().length })
              onPage('connect')
            }}
          >
            <MakingPicture />
            <p className="sx-make-line">{MAKE_LINE}</p>
            {/* What it is about goes on into the words the AI is given on the next page (mockup choice, 2026-12-19). */}
            <label className="sx-make-ask">
              <span>What Is It About?</span>
              <TextInput
                value={topic}
                placeholder="For example, fractions on a number line"
                data-testid="create-topic"
                onChange={event => onTopic(event.target.value)}
              />
            </label>
            <Key type="submit" width="full" data-testid="create-next">
              Next
              <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
            </Key>
          </m.form>
        )}
        {page === 'connect' && (
          <m.div key="connect" className="sx-make-page" data-testid="create-page-connect" {...slide}>
            <ConnectPanel topic={topic} />
            {hasAi && (
              <button type="button" className="sx-make-more sx-pressable" data-testid="create-open-connected" onClick={() => onPage('connected')}>
                {CONNECTED_TITLE}
                <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </m.div>
        )}
        {page === 'connected' && (
          <m.div key="connected" className="sx-make-page" data-testid="create-page-connected" {...slide}>
            <ConnectionsSection onConnect={() => onPage('connect')} />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/**
 * A lesson being made. It plays forward once and rests on the finished lesson: three lines are written in, each gets a
 * check, then Publish rises and the card lifts. Write, Check and Publish light up in turn below it and stay lit.
 */
function MakingPicture() {
  return (
    <div className="sx-make-picture" aria-hidden="true" data-testid="create-making-picture">
      <div className="sx-make-sheet">
        <div className="sx-make-sheet-top">
          <span className="sx-make-dot" />
          <span className="sx-make-title-bar" />
        </div>
        {[0, 1, 2].map(i => (
          <div key={i} className="sx-make-row" style={{ ['--i' as string]: i }}>
            <span className="sx-make-row-line" />
            <span className="sx-make-row-check">
              <Check size={12} strokeWidth={3.2} />
            </span>
          </div>
        ))}
        <span className="sx-make-publish">Publish</span>
        <span className="sx-make-cursor" />
      </div>
      <ol className="sx-make-beats">
        <li>Write</li>
        <li>Check</li>
        <li>Publish</li>
      </ol>
    </div>
  )
}
