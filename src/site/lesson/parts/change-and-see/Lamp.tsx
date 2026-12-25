/** A bulb. Its light is there all along and only fades in, so nothing is laid out again when it changes. Covered, it says that it is not known yet, which is not the same as dark. */
export function Lamp({ lit, covered }: { lit: boolean; covered: boolean }) {
  return (
    <span className="sx-lamp" data-lit={lit && !covered ? '' : undefined}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle className="sx-lamp-glow" cx="32" cy="26" r="26" />
        <path className="sx-lamp-glass" d="M32 9a17 17 0 0 0-10 30.7c1.7 1.3 2.6 3 2.8 5.3h14.4c.2-2.3 1.1-4 2.8-5.3A17 17 0 0 0 32 9Z" />
        <path className="sx-lamp-light" d="M32 9a17 17 0 0 0-10 30.7c1.7 1.3 2.6 3 2.8 5.3h14.4c.2-2.3 1.1-4 2.8-5.3A17 17 0 0 0 32 9Z" />
        {covered ? <text className="sx-lamp-ask" x="32" y="34" textAnchor="middle">?</text> : <path className="sx-lamp-wire" d="M28.5 44V31l3.5 3 3.5-3v13" />}
        <path className="sx-lamp-cap" d="M25.5 49h13M27.5 54h9" />
      </svg>
    </span>
  )
}
