import { memo, type CSSProperties, type Ref } from 'react'
import './theS.css'

const HALVES = ['left', 'right'] as const
type Side = (typeof HALVES)[number]

/** The S cut through its middle, as index.html draws it too: two hooks, each the other one turned half round. Its curves are a
 *  little more open than the small logo's (SyntaxLogo.tsx), so that its widest ground still leaves a space in them. */
const HOOK = 'M46 11.65H25.25a12.3 12.3 0 0 0 0 24.6H32.15V27.75H25.25a3.8 3.8 0 0 1 0-7.6H46z'

/** How far the S's own ground stands off it, in the S's units: its box is 38 of them. */
const EDGE = 1.5
/** The line round the S when the keyboard is on it, past all the ground it can have. */
const RING = 4.6
/** Ground that can grow is wider and wider outlines of the same shape, which come one after another (mark.css). */
const WIDER = [1.95, 2.4, 2.85, 3.3] as const

/** One half, with ground reaching this far round it. */
function Half({ side, reach = 0, nth }: { side: Side; reach?: number; nth?: number }) {
  return (
    <svg className={nth ? 'sx-s-piece sx-s-wider' : 'sx-s-piece'} viewBox="13 13 38 38" focusable="false" style={nth ? ({ '--nth': nth } as CSSProperties) : undefined}>
      <path d={HOOK} transform={side === 'right' ? 'rotate(180 32 32)' : undefined} fill="currentColor" stroke={reach ? 'currentColor' : undefined} strokeWidth={reach * 2} strokeLinejoin="round" />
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
        {(grows ? [EDGE, ...WIDER] : [EDGE]).map((reach, i) => <Half key={reach} side={side} reach={reach} nth={i} />)}
      </span>
    ))}
    {HALVES.map(side => (
      <span key={side} className="sx-s-half" data-half={side}>
        <Half side={side} />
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
