import { useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, Copy, ExternalLink } from 'lucide-react'
import { copyText } from '../core/copyText'
import { logInfo, logWarn } from '../core/log'
import { Key } from '../ui/key'
import { aiChoice } from './ai'
import type { AiName } from './contract'
import { CONNECT_ROUTES, connectLink } from './connect/routes'
import { HeldMessage } from './HeldMessage'
import { usePrefersReducedMotion } from './useMedia'

export const CREATE_PAGE_TITLES = ['Make Your Own Course', 'Connect Your AI'] as const
export const CREATE_LINE = 'Your AI writes it, Syntax checks it, you publish it.'

/** The order the design names them in (EXPERIENCE.md section 8). */
const POPUP_AIS: readonly AiName[] = ['chatgpt', 'claude', 'gemini']

/**
 * Create before an AI is connected (EXPERIENCE.md section 8): two pages of the same size.
 * 1. Make Your Own Course: one moving picture of a course being made, one line, and Next.
 * 2. Connect Your AI: the AIs as 3D buttons, then a full-width bar of Back and a raised strip that
 *    reads Choose Your AI and is not a button. Choosing an AI shows its one step in place.
 */
export function CreatePopup({ page, onPage, topic }: { page: 0 | 1; onPage: (next: 0 | 1) => void; topic: string }) {
  const reduced = usePrefersReducedMotion()
  const [ai, setAi] = useState<AiName | null>(null)
  const slide = reduced
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, x: page === 1 ? 40 : -40 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: page === 1 ? -40 : 40 },
        transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
      }

  return (
    <div className="sx-cp" data-testid="create-popup" data-page={page + 1}>
      <AnimatePresence mode="wait" initial={false}>
        {page === 0 ? (
          <m.div key="make" className="sx-cp-page" data-testid="create-page-make" {...slide}>
            <MakingPicture />
            <p className="sx-cp-line">{CREATE_LINE}</p>
            {topic.trim() && <p className="sx-cp-topic">You can ask it for: {topic.trim()}</p>}
            <div className="sx-cp-foot">
              <Key
                width="full"
                data-testid="create-next"
                onClick={() => {
                  logInfo('create', 'create.popup_next', 'Moved to Connect Your AI.')
                  onPage(1)
                }}
              >
                Next
                <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
              </Key>
            </div>
          </m.div>
        ) : (
          <m.div key="connect" className="sx-cp-page" data-testid="create-page-connect" {...slide}>
            <ul className="sx-cp-ais" aria-label="Your AI">
              {POPUP_AIS.map(id => {
                const choice = aiChoice(id)
                const chosen = ai === id
                return (
                  <li key={id}>
                    <button
                      type="button"
                      className="sx-key-choice sx-cp-ai"
                      aria-pressed={chosen}
                      data-testid={`create-ai-${id}`}
                      onClick={() => {
                        logInfo('create', 'create.route_opened', `Chose ${choice.label}.`, { ai: id })
                        setAi(id)
                      }}
                    >
                      <img src={choice.mark} alt="" width={34} height={34} draggable={false} />
                      <span className="sx-cp-ai-name">{choice.label}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <div className="sx-cp-step-slot">
              {ai ? <OneStep key={ai} ai={ai} /> : <p className="sx-cp-hint">Pick the AI you use. It takes one step.</p>}
            </div>
            <div className="sx-cp-foot sx-cp-bar">
              <Key
                tone="quiet"
                width="words"
                data-testid="create-back"
                onClick={() => {
                  setAi(null)
                  onPage(0)
                }}
              >
                <ArrowLeft size={18} strokeWidth={2.2} aria-hidden="true" />
                Back
              </Key>
              <div className="sx-cp-strip" data-testid="create-choose-strip" aria-hidden="true">
                Choose Your AI
              </div>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** The chosen AI's one step: copy Syntax's link, add it there. */
function OneStep({ ai }: { ai: AiName }) {
  const route = CONNECT_ROUTES[ai]
  const { label } = aiChoice(ai)
  const link = connectLink()
  const [copied, setCopied] = useState(false)
  const [held, setHeld] = useState(false)

  const copy = () => {
    if (!link) return
    void copyText(link, 'create').then(result => {
      const ok = result === 'copied'
      if (ok) logInfo('create', 'create.link_copied', "Copied Syntax's link.", { ai })
      else logWarn('create', 'create.copy_refused', "The browser did not copy Syntax's link.", { ai })
      setCopied(ok)
      setHeld(!ok)
    })
  }

  return (
    <div className="sx-cp-step" data-testid={`create-route-${ai}`}>
      <p className="sx-cp-step-words">
        Copy Syntax&apos;s link and add it in {label}. {route.add}
      </p>
      <div className="sx-cp-step-keys">
        <Key size="small" width="words" data-testid="create-copy-link" disabled={!link} onClick={copy}>
          {copied ? <Check size={16} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={16} strokeWidth={2} aria-hidden="true" />}
          {copied ? 'Copied' : link ? 'Copy the Link' : 'Link Coming Soon'}
        </Key>
        <Key
          size="small"
          width="words"
          tone="quiet"
          href={route.openHref}
          target="_blank"
          rel="noreferrer"
          data-testid="create-open-ai"
          onClick={() => logInfo('create', 'create.ai_opened', `Opened ${label}.`, { ai })}
        >
          Open {label}
          <ExternalLink size={15} strokeWidth={2} aria-hidden="true" />
        </Key>
      </div>
      {held && link && <HeldMessage text={link} say="The browser did not copy it, so it is selected below." />}
      <p className="sx-cp-step-rules">{route.rules}</p>
    </div>
  )
}

/**
 * A course being made, on a loop: lines are written in (your AI), each gets a check (Syntax),
 * then the finished course lifts with Publish (you).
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
        <span>Your AI</span>
        <span>Syntax</span>
        <span>You</span>
      </div>
    </div>
  )
}
