import { ChevronDown } from 'lucide-react'
import { Link } from 'wouter'
import { useShownTheme } from '../core/theme/colorMode'
import { isBetaChange, nameOf, type Change } from './changes'

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const DAY_AND_YEAR = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** "19 December", and its year once that is over. */
export function dayName(date: string): string {
  const day = new Date(date)
  return (day.getUTCFullYear() === new Date().getFullYear() ? DAY : DAY_AND_YEAR).format(day)
}

/** "24 December · v0.2.4 · Beta" */
export function UpdateMeta({ change, day = false }: { change: Change; day?: boolean }) {
  return (
    <p className="sx-news-meta">
      {day && <time dateTime={change.date}>{dayName(change.date)}</time>}
      {change.version && <span>{change.version}</span>}
      {isBetaChange(change) && <span data-testid="whats-new-beta">Beta</span>}
    </p>
  )
}

/** The update in the real app, by day or by night as the page is. */
export function UpdatePicture({ change }: { change: Change }) {
  const dark = useShownTheme() === 'dark'
  if (!change.picture) return null
  return <img className="sx-news-picture" src={dark ? change.picture.night : change.picture.day} width={1280} height={800} alt="" loading="lazy" decoding="async" />
}

/** From Stable to Beta, for what is only there. */
export function TryBeta({ change, onTryBeta }: { change: Change; onTryBeta?: () => void }) {
  if (!onTryBeta || !isBetaChange(change)) return null
  return (
    <button type="button" className="sx-news-link" data-testid="whats-new-try-beta" onClick={onTryBeta}>
      Try It on Beta
    </button>
  )
}

/** One small update: its name, which folds out to what changed. */
export function UpdateLine({ change, onGo, onTryBeta }: { change: Change; onGo?: () => void; onTryBeta?: () => void }) {
  return (
    <li data-testid="whats-new-update">
      <details className="sx-news-line">
        <summary>
          <span className="sx-news-line-name">{nameOf(change)}</span>
          <UpdateMeta change={change} />
          <ChevronDown size={18} strokeWidth={2.2} aria-hidden="true" />
        </summary>
        <div className="sx-news-line-more">
          {change.intro && <p className="sx-news-intro">{change.intro}</p>}
          <UpdatePicture change={change} />
          <UpdateParts change={change} onGo={onGo} />
          <TryBeta change={change} onTryBeta={onTryBeta} />
        </div>
      </details>
    </li>
  )
}

/** One update's parts: each part of Syntax that changed, with its points. A lead with a place to go is a link. */
export function UpdateParts({ change, onGo }: { change: Change; onGo?: () => void }) {
  return (
    <div className="sx-news-parts">
      {change.parts.map(part => (
        <section key={part.title}>
          <h4>{part.title}</h4>
          <ul>
            {part.points.map((point, i) => (
              <li key={i}>
                {point.labs && <span className="sx-news-labs">Labs</span>}
                {point.to ? (
                  <Link href={point.to} onClick={onGo}>
                    {point.lead}
                  </Link>
                ) : (
                  <strong>{point.lead}</strong>
                )}{' '}
                {point.text}
                {point.authors && point.authors.length > 0 && (
                  <span className="sx-news-authors">
                    {' '}by{' '}
                    {point.authors.map((author, index) => (
                      <span key={author}>
                        {index > 0 && ', '}
                        <a href={`https://github.com/${encodeURIComponent(author)}`} target="_blank" rel="noreferrer">
                          @{author}
                        </a>
                      </span>
                    ))}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
