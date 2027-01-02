// A line that comes with the answer is drawn from its start to its end at one speed: what runs is seen to run. The paper
// over it slides away and the line stands still, so a curve or a dashed line comes out as it is.
import type { CSSProperties, ReactNode } from 'react'

type At = readonly [x: number, y: number]

export function Run({ lines, clip, wide, children }: { lines: readonly (readonly At[])[]; clip: string; wide: number; children: ReactNode }) {
  const [from, to] = [lines[0]?.[0], lines[0]?.at(-1)]
  const middle = lines[0]?.[lines[0].length >> 1]
  // Something runs at the head of a straight one.
  const straight = lines.length === 1 && from && to && middle && Math.abs(from[1] + ((to[1] - from[1]) * (middle[0] - from[0])) / (to[0] - from[0] || 1) - middle[1]) < 0.5
  return (
    <g className="sx-plot-run" style={{ '--wide': `${wide}px`, ...(straight ? { '--from': `${from[0]}px, ${from[1]}px`, '--to': `${to[0]}px, ${to[1]}px` } : {}) } as CSSProperties}>
      <g clipPath={clip}><g>{children}</g></g>
      {straight ? <circle r={6.5} /> : null}
    </g>
  )
}

/** A line's equation as maths is set: its letters slant, and its numbers and signs stand. */
export const Formula = ({ text }: { text: string }) => <>{text.split(/([A-Za-z]+)/).map((part, i) => (i % 2 && part.length === 1 ? <tspan key={i} className="sx-plot-letter">{part}</tspan> : part))}</>
