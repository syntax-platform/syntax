import type { CSSProperties, Ref } from 'react'
import { SYNTAX_S } from '../components/SyntaxLogo'
import './theS.css'

const HALVES = ['left', 'right'] as const

/** SYNTAX_S cut through its middle: two hooks, each the other one turned half round. */
const INK = {
  left: 'M46 17.5H25.25a7.25 7.25 0 0 0 0 14.5H32.15',
  right: 'M18 46.5H38.75a7.25 7.25 0 0 0 0-14.5H31.85',
} as const

/** The same two hooks as shapes, so a line round them stands off the ink by the same amount everywhere. */
const SHAPE = {
  left: 'M46 13.25H25.25a11.5 11.5 0 0 0 0 23H32.15V27.75H25.25a3 3 0 0 1 0-6H46z',
  right: 'M18 50.75H38.75a11.5 11.5 0 0 0 0-23H31.85V36.25H38.75a3 3 0 0 1 0 6H18z',
} as const

/** How far the S's own ground stands off it, in the S's units: its box is 38 of them. */
const EDGE = 1.5
/** The line round the S when the keyboard is on it, past all the ground it can have. */
const RING = 4.6

/** Ground that can grow is eight of the same shape in one place; moved apart, one each way, they stand off the S evenly. */
const WAYS = Array.from({ length: 8 }, (_, i) => ({ '--x': Math.cos((i * Math.PI) / 4).toFixed(3), '--y': Math.sin((i * Math.PI) / 4).toFixed(3) }) as CSSProperties)

function Half({ side, reach, way }: { side: 'left' | 'right'; reach: number; way?: CSSProperties }) {
  return (
    <svg viewBox="13 13 38 38" focusable="false" style={way}>
      <path d={SHAPE[side]} fill="currentColor" stroke="currentColor" strokeWidth={reach * 2} strokeLinejoin="round" />
    </svg>
  )
}

function Ink({ side }: { side: 'left' | 'right' }) {
  return (
    <svg viewBox="13 13 38 38" fill="none" focusable="false">
      <path d={INK[side]} stroke="currentColor" strokeWidth={SYNTAX_S.stroke} />
    </svg>
  )
}

const drawn = (grows: boolean) => (
  <>
    {grows && (
      <span className="sx-s-ring">
        {HALVES.map(side => <Half key={side} side={side} reach={RING} />)}
      </span>
    )}
    {HALVES.map(side => (
      <span key={side} className="sx-s-half sx-s-edge" data-half={side}>
        {grows ? WAYS.map((way, i) => <Half key={i} side={side} reach={EDGE} way={way} />) : <Half side={side} reach={EDGE} />}
      </span>
    ))}
    {HALVES.map(side => (
      <span key={side} className="sx-s-half" data-half={side}>
        <Ink side={side} />
      </span>
    ))}
  </>
)
/** Nothing in it ever changes, so it is made once and React passes over it from then on. */
const PLAIN = drawn(false)
const GROWS = drawn(true)

/** The lower half alone, in the box of the whole S: in a hand it is what makes the way to Home whole (row/Row.tsx). */
export function LowerHalf() {
  return (
    <span className="sx-lower-half" aria-hidden="true">
      <Ink side="right" />
    </span>
  )
}

/**
 * The S on its own thin ground (places.css), which goes with it everywhere, so it reads on any part of the landscape. It
 * is two halves, so it can open: Home slides them apart and its places stand between them. `--mark-size` is its width.
 */
export function TheS({ ref, className, grows = false }: { ref?: Ref<HTMLSpanElement>; className?: string; grows?: boolean }) {
  return (
    <span ref={ref} className={className ? `sx-s ${className}` : 'sx-s'} aria-hidden="true">
      {grows ? GROWS : PLAIN}
    </span>
  )
}
