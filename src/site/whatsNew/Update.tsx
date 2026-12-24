import { useShownTheme } from '../core/theme/colorMode'
import { isBetaChange, type Change } from './changes'

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** The day an update came, as "19 December 2026". */
export function updateDay(change: Change): string {
  return DAY.format(new Date(change.date))
}

/** "24 December 2026 · v0.2.4 · Beta" */
export function UpdateDate({ change }: { change: Change }) {
  return (
    <p className="sx-whats-new-date">
      <time dateTime={change.date}>{updateDay(change)}</time>
      {change.version && <span data-testid="whats-new-version">{change.version}</span>}
      {isBetaChange(change) && <span data-testid="whats-new-beta">Beta</span>}
    </p>
  )
}

/** The update in the real app, by day or by night as the page is. */
export function UpdatePicture({ change }: { change: Change }) {
  const dark = useShownTheme() === 'dark'
  if (!change.picture) return null
  return <img className="sx-whats-new-picture" src={dark ? change.picture.night : change.picture.day} width={1280} height={800} alt="" loading="lazy" decoding="async" />
}

/** One update's parts: each part of Syntax that changed, with its points. A lead with a place to go is a link. */
export function UpdateParts({ change, onGo }: { change: Change; onGo?: () => void }) {
  return (
    <>
      {change.parts.map(part => (
        <section key={part.title} className="sx-whats-new-part">
          <h3>{part.title}</h3>
          <ul>
            {part.points.map(point => (
              <li key={point.lead}>
                {point.labs && <span className="sx-whats-new-labs">Labs</span>}
                {point.to ? (
                  <a href={point.to} onClick={onGo}>
                    {point.lead}
                  </a>
                ) : (
                  <strong>{point.lead}</strong>
                )}{' '}
                {point.text}
                {point.authors && point.authors.length > 0 && (
                  <span className="sx-whats-new-authors">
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
    </>
  )
}
