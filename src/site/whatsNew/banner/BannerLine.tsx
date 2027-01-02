import { shortLabelOf, type Versioned } from './choose'

/** What is written on a version's banner in the list: which it is, and its name under that. The arrow, where there is one, says that it opens. */
export function BannerLine({ of, name, beta = false, opens = true }: { of: Versioned; name: string; beta?: boolean; opens?: boolean }) {
  const label = shortLabelOf(of).replace(/^v/, '')
  const mark = beta && !label.includes('Beta') && <small data-testid="whats-new-beta"> Beta</small>
  return (
    <span className="sx-deck-line">
      <span className="sx-deck-words">
        {label && <span className="sx-deck-version">{label}{mark}</span>}
        <h3>{name}{!label && mark}</h3>
      </span>
      {opens && (
        <svg viewBox="0 0 32 32" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m8 12.5 8 8 8-8" stroke="#0b0c10" strokeWidth="11" />
          <path d="m8 12.5 8 8 8-8" stroke="#fff" strokeWidth="4.5" />
        </svg>
      )}
    </span>
  )
}
