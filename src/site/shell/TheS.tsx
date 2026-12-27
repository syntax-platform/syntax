import { memo, type CSSProperties, type Ref } from 'react'
import './theS.css'

const HALVES = ['left', 'right'] as const
type Side = (typeof HALVES)[number]

/** The left half of SYNTAX_S, a hook, cut again where its curve stands upright, so its arm can stand further off its base.
 *  Each runs 1 past that cut inside the other, which keeps them one shape while they part. */
const HOOK = {
  arm: 'M46 13.25H25.25A11.5 11.5 0 0 0 13.75 24.75L13.79 25.75H22.25V24.75A3 3 0 0 1 25.25 21.75H46z',
  base: 'M32.15 36.25H25.25A11.5 11.5 0 0 1 13.75 24.75L13.79 23.75H22.25V24.75A3 3 0 0 0 25.25 27.75H32.15z',
} as const
const PARTS = ['base', 'arm'] as const
type Part = (typeof PARTS)[number]

/** How far the S's own ground stands off it, in the S's units: its box is 38 of them. */
const EDGE = 1.5
/** The line round the S when the keyboard is on it, past all the ground it can have. */
const RING = 4.6

/** Ground that can grow is wider and wider outlines of the same shape, which come one after another (mark.css). */
const WIDER = [2.1, 2.7, 3.3] as const
/** The round end of the space left in a curve when the ground is widest and the arm is up (mark.css). */
const ROUND = 'M25.4 23.5H26a.475 .475 0 0 0 0 .95H25.4z'

/** One half, or a part of one, with ground reaching this far round it. The right half is the left one turned half round. */
function Piece({ side, parts, reach = 0, nth }: { side: Side; parts: readonly Part[]; reach?: number; nth?: number }) {
  return (
    <svg className={nth ? 'sx-s-piece sx-s-wider' : 'sx-s-piece'} viewBox="13 13 38 38" focusable="false" style={nth ? ({ '--nth': nth } as CSSProperties) : undefined}>
      <g transform={side === 'right' ? 'rotate(180 32 32)' : undefined} fill="currentColor">
        {parts.map(part => <path key={part} d={HOOK[part]} stroke={reach ? 'currentColor' : undefined} strokeWidth={reach * 2} strokeLinejoin="round" />)}
        {nth === WIDER.length && parts.includes('base') && <path d={ROUND} />}
      </g>
    </svg>
  )
}

/** A half whose arm and base move on their own. */
function Parts({ side, reaches }: { side: Side; reaches: readonly number[] }) {
  return PARTS.map(part => (
    <span key={part} className="sx-s-part" data-side={side} data-part={part}>
      {reaches.map((reach, i) => <Piece key={reach} side={side} parts={[part]} reach={reach} nth={i} />)}
    </span>
  ))
}

const drawn = (grows: boolean) => (
  <>
    {grows && (
      <span className="sx-s-ring">
        {HALVES.map(side => <Parts key={side} side={side} reaches={[RING]} />)}
      </span>
    )}
    {HALVES.map(side => (
      <span key={side} className="sx-s-half sx-s-edge" data-half={side}>
        {grows ? <Parts side={side} reaches={[EDGE, ...WIDER]} /> : <Piece side={side} parts={PARTS} reach={EDGE} />}
      </span>
    ))}
    {HALVES.map(side => (
      <span key={side} className="sx-s-half" data-half={side}>
        {grows ? <Parts side={side} reaches={[0]} /> : <Piece side={side} parts={PARTS} />}
      </span>
    ))}
  </>
)
/** Nothing in it ever changes, so it is made once and React passes over it from then on. */
const PLAIN = drawn(false)
const GROWS = drawn(true)

/**
 * The S on its own thin ground (places.css), which goes with it everywhere, so it reads on any part of the landscape. It
 * is two halves, so it can open: Home slides them apart and its places stand between them. `--mark-size` is its width.
 */
export const TheS = memo(function TheS({ ref, className, grows = false }: { ref?: Ref<HTMLSpanElement>; className?: string; grows?: boolean }) {
  return (
    <span ref={ref} className={className ? `sx-s ${className}` : 'sx-s'} aria-hidden="true">
      {grows ? GROWS : PLAIN}
    </span>
  )
})
