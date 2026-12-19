import type { ReactNode } from 'react'
import { ChevronRight, Link2 } from 'lucide-react'
import { copyText } from '../core/copyText'
import { IconButton } from '../ui/action'
import { pressLink } from '../ui/page'

/**
 * The page of one thing on Community: where you are, its picture, name and one main key, then what is inside it on the
 * left and its facts in quiet cards on the right. On a phone the cards come after.
 */
export function ItemPage({
  trail,
  picture,
  round = false,
  name,
  badge,
  maker,
  about,
  facts,
  action,
  side,
  testId,
  onNavigate,
  onNotice,
  children,
}: {
  /** The list it belongs to. */
  trail: { label: string; path: string }
  picture: ReactNode
  /** A person's picture is round; a lesson's is a cover. */
  round?: boolean
  name: string
  badge?: ReactNode
  maker?: { name: string; path: string }
  about: string
  facts: readonly string[]
  action?: ReactNode
  side: ReactNode
  testId: string
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  children: ReactNode
}) {
  const copyLink = () =>
    void copyText(window.location.href, 'community').then(result =>
      onNotice?.(result === 'copied' ? 'Link copied' : 'The link could not be copied. Copy it from the address bar.'),
    )
  return (
    <article className="sx-community-item" data-testid={testId}>
      <nav className="sx-community-trail" aria-label="Where You Are">
        <a href="#/community" onClick={event => pressLink(event, () => onNavigate('/community'))}>Community</a>
        <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
        <a href={`#${trail.path}`} onClick={event => pressLink(event, () => onNavigate(trail.path))}>{trail.label}</a>
      </nav>
      <header className="sx-community-item-head" data-round={round || undefined}>
        <div className="sx-community-item-picture">{picture}</div>
        <div className="sx-community-item-words">
          <h1>
            {name}
            {badge}
          </h1>
          <p className="sx-community-item-about">{about}</p>
          <p className="sx-community-item-facts">
            {maker && (
              <span>
                by <a href={`#${maker.path}`} onClick={event => pressLink(event, () => onNavigate(maker.path))}>{maker.name}</a>
              </span>
            )}
            {facts.map(fact => <span key={fact}>{fact}</span>)}
          </p>
        </div>
        <div className="sx-community-item-actions">
          {action}
          <IconButton aria-label="Copy Link" title="Copy Link" data-testid="community-copy-link" onClick={copyLink}>
            <Link2 size={18} strokeWidth={2} aria-hidden="true" />
          </IconButton>
        </div>
      </header>
      <div className="sx-community-item-body">
        <div className="sx-community-item-main">{children}</div>
        <aside className="sx-community-item-side" aria-label="Details">{side}</aside>
      </div>
    </article>
  )
}
