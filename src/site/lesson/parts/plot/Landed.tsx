// The learner's own answer, drawn into the graph where it truly lands. What was asked about stays under it.
import type { AnswerLook } from '../../../course/pageTypes'

export interface Drop {
  look: AnswerLook
  /** A curve, as a path. */
  line?: string
  /** A point. `past` is the way it lies, in degrees, when that is off the graph. */
  at?: { x: number; y: number; past?: number }
  /** From the point straight to the curve it misses. */
  miss?: number
}

export function Landed({ drop: { look, line, at, miss }, still, clip }: { drop: Drop; still: boolean; clip: string }) {
  return (
    <g className="sx-plot-landed" data-look={look} data-still={still || undefined}>
      {line ? <g clipPath={clip}><g className="sx-plot-drop"><path className="sx-plot-curve" d={line} /></g></g> : null}
      {at && miss !== undefined ? <path className="sx-plot-miss" d={`M${at.x} ${at.y}V${miss}`} /> : null}
      {at ? (
        <g className="sx-plot-drop">
          {at.past === undefined
            ? <circle className="sx-plot-dot" cx={at.x} cy={at.y} r={10} />
            : <path className="sx-plot-dot" d="M12 0L-8 -11V11Z" transform={`translate(${at.x} ${at.y}) rotate(${at.past})`} />}
        </g>
      ) : null}
    </g>
  )
}
