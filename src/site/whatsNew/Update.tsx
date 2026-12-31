import { Link } from 'wouter'
import { getChannel } from '../core/channel'
import { useShownTheme } from '../core/theme/colorMode'
import { Banner } from './banner/Banner'
import { BannerLine } from './banner/BannerLine'
import { labelOf } from './banner/choose'
import { isBetaChange, isLarge, type Change } from './changes'

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const DAY_AND_YEAR = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** "19 December", and its year once that is over. */
export function dayName(date: string): string {
  const day = new Date(date)
  return (day.getUTCFullYear() === new Date().getFullYear() ? DAY : DAY_AND_YEAR).format(day)
}

/** Whether to say that a version is only on Beta: only Stable has versions it does not have yet. */
export const onlyOnBeta = (change: Change, channel = getChannel()) => channel === 'stable' && isBetaChange(change)

/** "24 December · v1.0.0 Beta 9" */
export function UpdateMeta({ change, day = false }: { change: Change; day?: boolean }) {
  const label = labelOf(change)
  return (
    <p className="sx-news-meta">
      {day && <time dateTime={change.date}>{dayName(change.date)}</time>}
      {label && <span>{label}</span>}
      {onlyOnBeta(change) && !label.includes('Beta') && <span data-testid="whats-new-beta">Beta</span>}
    </p>
  )
}

/** Its banner, with the real app in it by day or by night, as the page is. */
export function UpdateBanner({ change, large = isLarge(change), titled }: { change: Change; large?: boolean; titled?: boolean }) {
  const dark = useShownTheme() === 'dark'
  const { picture } = change
  return <Banner of={change} large={large} titled={titled} screens={picture && [{ src: dark ? picture.night : picture.day, phone: picture.phone }]} />
}

/** From Stable to Beta, for what is only there. */
function TryBeta({ change, onTryBeta }: { change: Change; onTryBeta?: () => void }) {
  if (!onTryBeta || !isBetaChange(change)) return null
  return (
    <button type="button" className="sx-news-link" data-testid="whats-new-try-beta" onClick={onTryBeta}>
      Try It on Beta
    </button>
  )
}

/** One version: its banner, which opens to what changed. One whose name says it all does not open. */
export function UpdateRow({ change, onGo, onTryBeta }: { change: Change; onGo?: () => void; onTryBeta?: () => void }) {
  const more = Boolean(change.intro || change.parts.length || change.picture || (onTryBeta && isBetaChange(change)))
  const face = (
    <>
      <UpdateBanner change={change} titled={!change.banner?.word} />
      <BannerLine of={change} name={change.name} beta={onlyOnBeta(change)} opens={more} />
    </>
  )
  return (
    <li data-testid="whats-new-update" data-version={change.version}>
      {more ? (
        <details>
          <summary>{face}</summary>
          <div className="sx-deck-more">
            {change.intro && <p className="sx-news-intro">{change.intro}</p>}
            <UpdateParts change={change} onGo={onGo} />
            <TryBeta change={change} onTryBeta={onTryBeta} />
          </div>
        </details>
      ) : (
        <div className="sx-deck-plain">{face}</div>
      )}
    </li>
  )
}

/** One version as a few quiet lines, for the pop-up: its number and day, its name, and what changed. */
export function UpdateBrief({ change, onGo }: { change: Change; onGo?: () => void }) {
  return (
    <li className="sx-news-brief" data-testid="whats-new-update" data-version={change.version}>
      <UpdateMeta change={change} day />
      <h4 className="sx-news-brief-name">{change.name}</h4>
      {change.intro && <p>{change.intro}</p>}
      <UpdateParts change={change} onGo={onGo} />
    </li>
  )
}

/** One update's parts: each part of Syntax that changed, with its points. A lead with a place to go is a link. */
export function UpdateParts({ change, onGo }: { change: Change; onGo?: () => void }) {
  if (!change.parts.length) return null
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
                  point.lead && <strong>{point.lead}</strong>
                )}{point.lead && ' '}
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
