import { FlaskConical } from 'lucide-react'
import type { Change, ChangeTag, ReleaseBanner } from './changes'

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

const TAG_LABELS: Record<ChangeTag, string> = {
  new: 'New',
  labs: 'Labs',
  improved: 'Improved',
  fixed: 'Fixed',
}

/** The day an update came, as "19 December 2026". */
export function updateDay(change: Change): string {
  return DAY.format(new Date(change.date))
}

export function TagPill({ tag }: { tag: ChangeTag }) {
  return (
    <span className="sx-news-tag" data-tag={tag}>
      {TAG_LABELS[tag]}
    </span>
  )
}

/** Handcrafted miniature visual vignette for major releases so each update is scannable at a glance. */
export function ReleaseVisual({ banner, beta }: { banner: ReleaseBanner; beta?: boolean }) {
  return (
    <div className="sx-news-visual" data-banner={banner} data-beta={beta || undefined} aria-hidden="true">
      {banner === 'channels' && (
        <div className="sx-news-art-channels">
          <div className="sx-news-art-pillrow">
            <span className="sx-news-art-pill">General</span>
            <span className="sx-news-art-pill is-lit">
              <FlaskConical size={12} strokeWidth={2.4} />
              Labs
            </span>
            <span className="sx-news-art-pill">About</span>
          </div>
          <div className="sx-news-art-channel-card">
            <span className="sx-news-art-word">Syntax <b>Beta</b></span>
            <span className="sx-news-art-switch">
              <i>Stable</i>
              <i className="is-on">Beta</i>
            </span>
          </div>
        </div>
      )}
      {banner === 'library' && (
        <div className="sx-news-art-library">
          <div className="sx-news-art-tile is-hero">
            <span className="sx-news-art-chip">Last Played</span>
            <span className="sx-news-art-bar" />
            <span className="sx-news-art-bar is-short" />
          </div>
          <div className="sx-news-art-tile is-new">
            <span className="sx-news-art-chip">Just Made</span>
            <span className="sx-news-art-bar" />
          </div>
          <div className="sx-news-art-tile">
            <span className="sx-news-art-bar" />
          </div>
        </div>
      )}
      {banner === 'buttons' && (
        <div className="sx-news-art-buttons">
          <span className="sx-news-art-key is-blue" />
          <span className="sx-news-art-key is-violet" />
          <span className="sx-news-art-key is-amber" />
          <span className="sx-news-art-key is-teal" />
        </div>
      )}
      {banner === 'community' && (
        <div className="sx-news-art-community">
          <div className="sx-news-art-pillrow">
            <span className="sx-news-art-pill is-lit">Discover</span>
            <span className="sx-news-art-pill">Courses</span>
            <span className="sx-news-art-pill">Bundles</span>
            <span className="sx-news-art-pill">Makers</span>
          </div>
          <div className="sx-news-art-dots">
            <i />
            <i />
            <i />
          </div>
        </div>
      )}
    </div>
  )
}

/** One update's parts: each part of Syntax that changed, with its points and scannable tags. */
export function UpdateParts({ change, onGo }: { change: Change; onGo?: () => void }) {
  return (
    <div className="sx-whats-new-parts">
      {change.parts.map(part => (
        <section key={part.title} className="sx-whats-new-part">
          <h3>{part.title}</h3>
          <ul>
            {part.points.map(point => (
              <li key={point.lead}>
                {point.tag && <TagPill tag={point.tag} />}
                <span className="sx-whats-new-point-copy">
                  {point.to ? (
                    <a href={`#${point.to}`} onClick={onGo}>
                      {point.lead}
                    </a>
                  ) : (
                    <strong>{point.lead}</strong>
                  )}{' '}
                  {point.text}
                  {point.authors && point.authors.length > 0 && (
                    <span className="sx-whats-new-authors">
                      {point.authors.map(author => (
                        <a
                          key={author}
                          className="sx-whats-new-author"
                          href={`https://github.com/${encodeURIComponent(author)}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          @{author}
                        </a>
                      ))}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
