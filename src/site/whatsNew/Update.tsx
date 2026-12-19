import type { Change } from './changes'

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** The day an update came, as "19 December 2026". */
export function updateDay(change: Change): string {
  return DAY.format(new Date(change.date))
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
                {point.to ? (
                  <a href={`#${point.to}`} onClick={onGo}>
                    {point.lead}
                  </a>
                ) : (
                  <strong>{point.lead}</strong>
                )}{' '}
                {point.text}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
