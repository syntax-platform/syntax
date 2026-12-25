import { useRef } from 'react'
import { useSway } from '../core/useSway'

const GLASS = 'M32 6a19 19 0 0 0-11 34.500c1.800 1.400 2.800 3.200 3 5.500h16c.2-2.300 1.200-4.100 3-5.500A19 19 0 0 0 32 6Z'

/** A bulb. Its light is there all along and only fades in, so nothing is laid out again when it changes. `glow`, 0 to 1,
    dims it. Covered, it says that it is not known yet, which is not the same as dark. */
export function Lamp({ lit, covered, glow = 1 }: { lit: boolean; covered: boolean; glow?: number }) {
  const on = lit && !covered
  const light = useRef<SVGGElement>(null)
  useSway(on ? glow : 0, [260, 30], at => { if (light.current) light.current.style.opacity = String(Math.max(0, Math.min(1, at))) })
  return (
    <span className="sx-lamp" data-lit={on ? '' : undefined}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path className="sx-lamp-glass" d={GLASS} />
        <g ref={light}>
          <circle className="sx-lamp-glow" cx="32" cy="25" r="30" />
          <circle className="sx-lamp-near" cx="32" cy="25" r="24" />
          <path className="sx-lamp-light" d={GLASS} />
        </g>
        {covered ? <text className="sx-lamp-ask" x="32" y="33" textAnchor="middle">?</text> : <path className="sx-lamp-wire" d="M28 45V29l4 3.500 4-3.500v16" />}
        <path className="sx-lamp-cap" d="M25 50.500h14M27 56h10" />
      </svg>
    </span>
  )
}
