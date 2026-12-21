import { useEffect, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, FlaskConical, Sparkles } from 'lucide-react'
import { getChannel, type SyntaxChannel } from '../core/channel'
import { switchChannel } from '../core/channelPreference'
import { Page } from '../ui/page'
import { CHANGES, isBetaChange, type Change } from './changes'
import { ReleaseVisual, TagPill, UpdateParts, updateDay } from './Update'
import { markWhatsNewSeen } from './whatsNewState'
import './whatsNew.css'

export interface WhatsNewPageProps {
  channel?: SyntaxChannel
  /** Override Beta switch navigation in tests. */
  onTryBeta?: (url: string) => void
}

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const

/**
 * Every update to Syntax on one page, newest first, each beside its day.
 * On Beta and Dev, Beta updates appear at the top with a Beta badge.
 * On Stable, Stable updates show by default, with a smooth "Show Beta" toggle to reveal upcoming Beta updates.
 */
export function WhatsNewPage({ channel, onTryBeta }: WhatsNewPageProps) {
  const activeChannel = channel ?? getChannel()
  const isStable = activeChannel === 'stable'
  const [showBetaOnStable, setShowBetaOnStable] = useState(false)
  const reducedMotion = Boolean(useReducedMotion())

  const betaChanges = CHANGES.filter(isBetaChange)
  const stableChanges = CHANGES.filter(change => !isBetaChange(change))
  const showBetaList = !isStable || showBetaOnStable

  useEffect(() => {
    try {
      markWhatsNewSeen(localStorage, activeChannel)
    } catch {
      // markWhatsNewSeen logs its own failure; the page reads the same.
    }
  }, [activeChannel])

  const betaToggleAction =
    isStable && betaChanges.length > 0 ? (
      <button
        type="button"
        className="sx-news-beta-toggle sx-pressable"
        aria-pressed={showBetaOnStable}
        data-active={showBetaOnStable || undefined}
        data-testid="whats-new-show-beta"
        onClick={() => setShowBetaOnStable(value => !value)}
      >
        <FlaskConical size={15} strokeWidth={2.2} aria-hidden="true" />
        <span>{showBetaOnStable ? 'Showing Beta' : `Show Beta (${betaChanges.length})`}</span>
      </button>
    ) : undefined

  return (
    <Page
      title="What's New"
      lead={isStable ? 'Every Syntax release, newest first.' : 'Beta updates ahead of Stable, followed by every release.'}
      actions={betaToggleAction}
      icon={Sparkles}
      hue="amber"
      scene="news"
      width="read"
      className="sx-news-page"
      testId="page-whats-new"
    >
      <div className="sx-news-timeline">
        <AnimatePresence initial={false}>
          {showBetaList && betaChanges.length > 0 && (
            <m.ol
              key="beta-updates"
              className="sx-news sx-news-beta-group"
              aria-label="Beta Updates"
              data-testid="whats-new-beta-group"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.34, ease: EASE_OUT_EXPO } }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -10, transition: { duration: 0.2, ease: EASE_OUT_EXPO } }}
            >
              {betaChanges.map((change, index) => (
                <ReleaseRow
                  key={change.id}
                  change={change}
                  isLatest={index === 0}
                  showTryBeta={isStable}
                  onTryBeta={() => switchChannel('beta', { keepHash: true, source: 'settings', navigate: onTryBeta })}
                />
              ))}
            </m.ol>
          )}
        </AnimatePresence>

        <ol className="sx-news" aria-label="Updates">
          {stableChanges.map((change, index) => (
            <ReleaseRow
              key={change.id}
              change={change}
              isLatest={index === 0 && (!showBetaList || betaChanges.length === 0)}
              showTryBeta={false}
            />
          ))}
        </ol>
      </div>
    </Page>
  )
}

function ReleaseRow({
  change,
  isLatest,
  showTryBeta,
  onTryBeta,
}: {
  change: Change
  isLatest: boolean
  showTryBeta: boolean
  onTryBeta?: () => void
}) {
  const beta = isBetaChange(change)
  return (
    <li
      className="sx-news-update"
      data-testid="whats-new-page-update"
      data-channel={beta ? 'beta' : 'stable'}
      data-latest={isLatest || undefined}
    >
      <div className="sx-news-when">
        <span className="sx-news-dot" aria-hidden="true" />
        <time dateTime={change.date}>{updateDay(change)}</time>
        <div className="sx-news-badges">
          {change.version && (
            <span className="sx-news-version" data-testid="whats-new-page-version">
              {change.version}
            </span>
          )}
          {beta && (
            <span className="sx-news-beta-pill" data-testid="whats-new-beta-badge">
              <FlaskConical size={12} strokeWidth={2.3} aria-hidden="true" />
              <span>Beta</span>
            </span>
          )}
          {isLatest && <span className="sx-news-latest">Latest</span>}
        </div>
      </div>

      <article className="sx-news-body" data-beta={beta || undefined}>
        {change.banner && <ReleaseVisual banner={change.banner} beta={beta} />}

        <div className="sx-news-card-inner">
          {(change.title || change.summary || (change.tags && change.tags.length > 0)) && (
            <header className="sx-news-card-head">
              {change.tags && change.tags.length > 0 && (
                <div className="sx-news-card-tags">
                  {change.tags.map(tag => (
                    <TagPill key={tag} tag={tag} />
                  ))}
                </div>
              )}
              {change.title && <h2 className="sx-news-card-title">{change.title}</h2>}
              {change.summary && <p className="sx-news-card-summary">{change.summary}</p>}
            </header>
          )}

          <UpdateParts change={change} />

          {showTryBeta && onTryBeta && (
            <div className="sx-news-try-beta">
              <span>This update is live on Syntax Beta ahead of Stable.</span>
              <button
                type="button"
                className="sx-news-try-beta-btn"
                data-testid="whats-new-try-beta"
                onClick={onTryBeta}
              >
                <span>Try on Beta</span>
                <ArrowUpRight size={14} strokeWidth={2.3} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </article>
    </li>
  )
}
