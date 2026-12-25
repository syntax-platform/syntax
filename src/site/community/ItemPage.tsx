import type { ReactNode } from 'react'
import { ChevronRight, Link2 } from 'lucide-react'
import { copyText } from '../core/copyText'
import { IconButton } from '../ui/action'
import { pressLink } from '../ui/page'
import { courseColorVars } from '../home/HomeDecor'
import type { CommunityCourse } from './community'
import { Cover } from './CommunityCards'
import { useCommunity } from './communityHost'
import { COMMUNITY } from './communityPath'

/**
 * The page of one thing on Community: where you are, its picture, name and one main key, then what is inside it on the
 * left and its facts in quiet cards on the right. On a phone the cards come after.
 */
export function ItemPage({
  trail,
  picture,
  cover,
  round = false,
  name,
  badge,
  maker,
  about,
  facts,
  action,
  side,
  testId,
  children,
}: {
  /** The list it belongs to. */
  trail: { label: string; path: string }
  picture?: ReactNode
  /** A course: its head is its own cover. */
  cover?: CommunityCourse['course']
  /** A person's picture is round; a course's is a cover. */
  round?: boolean
  name: string
  badge?: ReactNode
  maker?: { name: string; path: string }
  about: string
  facts: readonly string[]
  action?: ReactNode
  side: ReactNode
  testId: string
  children: ReactNode
}) {
  const { go, notice } = useCommunity()
  const home = COMMUNITY.place('discover')
  const copyLink = () =>
    void copyText(window.location.href, 'community').then(result =>
      notice(result === 'copied' ? 'Link copied' : 'The link could not be copied. Copy it from the address bar.'),
    )
  return (
    <article className="sx-community-item" data-testid={testId}>
      <nav className="sx-community-trail" aria-label="Where You Are">
        <a href={home} onClick={event => pressLink(event, () => go(home))}>Community</a>
        <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
        <a href={trail.path} onClick={event => pressLink(event, () => go(trail.path))}>{trail.label}</a>
      </nav>
      <header className={cover ? 'sx-community-item-head cp-colour' : 'sx-community-item-head'} style={cover && courseColorVars(cover.hue)} data-round={round || undefined}>
        {cover ? <Cover course={cover} /> : <div className="sx-community-item-picture">{picture}</div>}
        <div className="sx-community-item-words">
          <h1>
            {/* The mark stays on the line of the last word. */}
            {name.slice(0, name.lastIndexOf(' ') + 1)}
            <span className="sx-community-item-last">{name.slice(name.lastIndexOf(' ') + 1)}{badge}</span>
          </h1>
          {about && <p className="sx-community-item-about">{about}</p>}
          <p className="sx-community-item-facts">
            {maker && (
              <span>
                by <a href={maker.path} onClick={event => pressLink(event, () => go(maker.path))}>{maker.name}</a>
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
