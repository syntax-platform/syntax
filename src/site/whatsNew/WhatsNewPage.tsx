import { changingSoon, cutOffDay } from '@syntax-platform/course/retiring'
import { Sparkles } from 'lucide-react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { getChannel, type SyntaxChannel } from '../core/channel'
import { switchChannel } from '../core/channelPreference'
import { Page } from '../ui/page'
import { CHANGES, isBetaChange, type Change } from './changes'
import { UpdateParts, updateDay } from './Update'
import { markWhatsNewSeen } from './whatsNewState'
import './whatsNew.css'

export interface WhatsNewPageProps {
  channel?: SyntaxChannel
  /** Where Try It on Beta goes instead of leaving the page; tests use it. */
  onTryBeta?: (url: string) => void
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const

/**
 * Every update to Syntax on one page, newest first, each beside its day. Opening it counts as having seen them.
 * On Stable, updates that are only on Beta so far wait behind Show Beta.
 */
export function WhatsNewPage({ channel, onTryBeta }: WhatsNewPageProps) {
  const activeChannel = channel ?? getChannel()
  const onStable = activeChannel === 'stable'
  const [showBeta, setShowBeta] = useState(false)
  const reducedMotion = Boolean(useReducedMotion())
  const betaChanges = CHANGES.filter(isBetaChange)
  const stableChanges = CHANGES.filter(change => !isBetaChange(change))
  const betaShown = !onStable || showBeta

  useEffect(() => {
    try {
      markWhatsNewSeen(localStorage, activeChannel)
    } catch {
      // markWhatsNewSeen logs its own failure; the page reads the same.
    }
  }, [activeChannel])

  const tryBeta = onStable ? () => switchChannel('beta', { source: 'settings', navigate: onTryBeta }) : undefined

  return (
    <Page title="What's New" icon={Sparkles} hue="amber" scene="news" width="read" className="sx-news-page" testId="page-whats-new">
      <ChangingSoon />
      {onStable && betaChanges.length > 0 && (
        <p className="sx-news-beta-note sx-news-beta-intro">
          {betaChanges.length === 1 ? 'One update is on Beta and not on Stable yet.' : `${betaChanges.length} updates are on Beta and not on Stable yet.`}{' '}
          <button
            type="button"
            className="sx-news-link"
            aria-expanded={showBeta}
            data-testid="whats-new-show-beta"
            onClick={() => setShowBeta(shown => !shown)}
          >
            {showBeta ? 'Hide Beta' : 'Show Beta'}
          </button>
        </p>
      )}
      <AnimatePresence initial={false}>
        {betaShown && betaChanges.length > 0 && (
          <m.ol
            key="beta"
            className="sx-news"
            aria-label="Beta Updates"
            data-testid="whats-new-beta-group"
            initial={{ opacity: 0, y: reducedMotion ? 0 : -8 }}
            animate={{ opacity: 1, y: 0, transition: { duration: reducedMotion ? 0.12 : 0.3, ease: EASE_OUT } }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -6, transition: { duration: 0.16, ease: EASE_OUT } }}
          >
            {betaChanges.map(change => (
              <UpdateRow key={change.id} change={change} onTryBeta={tryBeta} />
            ))}
          </m.ol>
        )}
      </AnimatePresence>
      <ol className="sx-news" aria-label="Updates">
        {stableChanges.map(change => (
          <UpdateRow key={change.id} change={change} />
        ))}
      </ol>
    </Page>
  )
}

/** What stops working soon, and when (packages/course/src/retiring.ts), above every update on every channel. */
function ChangingSoon() {
  const soon = changingSoon()
  if (soon.length === 0) return null
  const days = [...new Set(soon.map(({ item }) => cutOffDay(item)))]
  const change: Change = {
    id: 'changing-soon',
    date: soon[0]!.item.cutOff,
    parts: days.map(day => ({
      title: `On ${day}`,
      points: soon.filter(({ item }) => cutOffDay(item) === day).map(({ item }) => ({ lead: `${item.title}.`, text: `${item.change} ${item.step}` })),
    })),
  }
  return (
    <ol className="sx-news" aria-label="Changing Soon">
      <li className="sx-news-update" data-testid="whats-new-changing-soon">
        <header className="sx-news-when">
          <span className="sx-news-soon">Changing Soon</span>
        </header>
        <article className="sx-news-body">
          <UpdateParts change={change} />
        </article>
      </li>
    </ol>
  )
}

function UpdateRow({ change, onTryBeta }: { change: Change; onTryBeta?: () => void }) {
  return (
    <li className="sx-news-update" data-testid="whats-new-page-update">
      <header className="sx-news-when">
        <time dateTime={change.date}>{updateDay(change)}</time>
        {change.version && (
          <span className="sx-news-version" data-testid="whats-new-page-version">
            {change.version}
          </span>
        )}
        {isBetaChange(change) && (
          <span className="sx-news-version" data-testid="whats-new-beta-badge">
            Beta
          </span>
        )}
      </header>
      <article className="sx-news-body">
        <UpdateParts change={change} />
        {onTryBeta && (
          <p className="sx-news-beta-note">
            <button type="button" className="sx-news-link" data-testid="whats-new-try-beta" onClick={onTryBeta}>
              Try It on Beta
            </button>
          </p>
        )}
      </article>
    </li>
  )
}
