import { useEffect } from 'react'
import { ChevronDown } from 'lucide-react'
import { getChannel, type SyntaxChannel } from '../core/channel'
import { switchChannel } from '../core/channelPreference'
import { CHANGES, isBetaChange, type Change } from './changes'
import { UpdateDate, UpdateParts, UpdatePicture } from './Update'
import { markWhatsNewSeen } from './whatsNewState'
import './whatsNew.css'

export interface WhatsNewPageProps {
  channel?: SyntaxChannel
  /** Where Try It on Beta goes instead of leaving the page; tests use it. */
  onTryBeta?: (url: string) => void
}

/**
 * Every version of Syntax, newest first: its picture and what it is about, with the newest one open and the others one
 * press away, on a sheet over the picture that Syntax stands in, as on the website. Opening the page counts as having seen them. On Stable, what is only on Beta says so and leads there.
 */
export function WhatsNewPage({ channel, onTryBeta }: WhatsNewPageProps) {
  const activeChannel = channel ?? getChannel()
  const tryBeta = activeChannel === 'stable' ? () => switchChannel('beta', { source: 'settings', navigate: onTryBeta }) : undefined
  useEffect(() => markWhatsNewSeen(localStorage, activeChannel), [activeChannel])

  return (
    <div className="sx-news-page" data-testid="page-whats-new">
      <h1>What's New</h1>
      <div className="sx-news-sheet">
        <ol className="sx-news" aria-label="Updates">
          {CHANGES.map((change, i) => <UpdateRow key={change.id} change={change} open={i === 0} onTryBeta={tryBeta} />)}
        </ol>
      </div>
    </div>
  )
}

const listOf = (change: Change) => {
  const points = change.parts.flatMap(part => part.points)
  return `${points.length} ${points.length === 1 ? 'Change' : 'Changes'}`
}

function UpdateRow({ change, open, onTryBeta }: { change: Change; open: boolean; onTryBeta?: () => void }) {
  return (
    <li className="sx-news-update" data-testid="whats-new-page-update">
      <UpdateDate change={change} />
      <h2 data-plain={!change.name || undefined}>{change.name ?? change.parts.map(part => part.title).join(', ')}</h2>
      {change.intro && <p className="sx-news-intro">{change.intro}</p>}
      <UpdatePicture change={change} />
      <details className="sx-news-more" open={open}>
        <summary>
          {listOf(change)}
          <ChevronDown size={18} strokeWidth={2.2} aria-hidden="true" />
        </summary>
        <UpdateParts change={change} />
      </details>
      {onTryBeta && isBetaChange(change) && (
        <button type="button" className="sx-news-link" data-testid="whats-new-try-beta" onClick={onTryBeta}>
          Try It on Beta
        </button>
      )}
    </li>
  )
}
