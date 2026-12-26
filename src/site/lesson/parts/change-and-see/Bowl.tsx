// A chance as the balls it is drawn from: so many of one colour among all in the bowl. Under it one scale is used twice,
// for the chance itself and for twenty balls that were really drawn, so that luck is seen beside it.
import type { CSSProperties } from 'react'
import { TRIES } from '@syntax-platform/course'
import { Rich } from '../core/Rich'
import type { Balls } from './parts'
import type { Mark } from './drawn'
import { pileOf } from './pile'
import { tintOf } from './Build'
import './bowl.css'

/** Where the opening of the bowl is, over its middle, when its radius is 1. */
const BRIM = -0.45
const COLOURS = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'violet', 'pink', 'black', 'white', 'grey', 'gray', 'brown'] as const
/** A ball that is called red is red. */
const calledOf = (label: string) => COLOURS.find(colour => new RegExp(`\\b${colour}\\b`, 'i').test(label))
export const colourOf = (label: string, of: number | null) => ({ 'data-tint': tintOf(of), 'data-colour': calledOf(label) })

/** Which colour lies where: mixed, and the same each time. */
function mixed(counts: readonly number[]): number[] {
  const all = counts.reduce((sum, many) => sum + many, 0)
  const put = counts.map(() => 0)
  return Array.from({ length: all }, (_, at) => {
    const next = counts.map((many, i) => (put[i]! < many ? ((at + 1) * many) / all - put[i]! : -Infinity))
    const i = next.indexOf(Math.max(...next))
    put[i]! += 1
    return i
  })
}

export function Bowl({ balls, counts }: { balls: Balls; counts: readonly number[] }) {
  const kinds = [balls.won, ...balls.others]
  const { r, spots } = pileOf(balls.most, BRIM - 0.04)
  const rim = Math.sqrt(1 - BRIM * BRIM)
  const glass = `M${-rim} ${BRIM}A1 1 0 1 0 ${rim} ${BRIM}`
  return (
    <svg className="sx-bowl" viewBox="-1.05 -0.6 2.1 1.78" aria-hidden="true">
      <path className="sx-bowl-foot" d="M-.34 .93H.34L.42 1.1A.05 .05 0 0 1 .37 1.16H-.37A.05 .05 0 0 1 -.42 1.1Z" />
      <path className="sx-bowl-back" d={`${glass}A${rim} .1 0 0 0 ${-rim} ${BRIM}Z`} />
      <path className="sx-bowl-lip" d={`M${-rim} ${BRIM}A${rim} .1 0 0 1 ${rim} ${BRIM}`} />
      {mixed(counts).map((kind, at) => {
        const spot = spots[at]!
        return (
          <g key={at} className="sx-ball" {...colourOf(kinds[kind]!.label, kinds[kind]!.of)} transform={`translate(${spot.x} ${spot.y}) scale(${r})`}>
            <circle className="sx-ball-side" r=".97" />
            <circle className="sx-ball-face" cy="-.09" r=".88" />
            <ellipse className="sx-ball-shine" cx="-.3" cy="-.5" rx=".24" ry=".13" transform="rotate(-28 -.3 -.5)" />
          </g>
        )
      })}
      <path className="sx-bowl-glass" d={glass} />
      <path className="sx-bowl-shine" d="M-.86 -.12A.87 .87 0 0 0 -.62 .6" />
      <path className="sx-bowl-lip" d={`M${-rim} ${BRIM}A${rim} .1 0 0 0 ${rim} ${BRIM}`} />
    </svg>
  )
}

/** The chance along one line, and the balls that were drawn along the same. */
export function Chance({ chance, balls, marks, rounds }: { chance: number; balls: Balls; marks: readonly (Mark & { met?: boolean })[]; rounds: readonly boolean[][] }) {
  const won = colourOf(balls.won.label, balls.won.of)
  /** The drawn ones gather at the two ends, each under its own part of the line. */
  const last = rounds.at(-1)
  const came = last?.filter(Boolean).length ?? 0
  const all = rounds.flat()
  const other = colourOf(balls.others[0]?.label ?? '', balls.others[0]?.of ?? null)
  return (
    <div className="sx-chance" style={{ '--chance': chance } as CSSProperties} aria-hidden="true">
      <span className="sx-chance-bar">
        <i {...other} />
        <i {...won} data-won="" />
      </span>
      {marks.map(mark => <span key={mark.says} className="sx-chance-goal" data-met={mark.met} style={{ left: `${mark.at}%` }}><b>{mark.says}</b></span>)}
      <span className="sx-chance-row">{Array.from({ length: TRIES }, (_, i) => <i key={i} data-came={last ? i < came : undefined} {...(last ? (i < came ? won : other) : {})} />)}</span>
      <p className="sx-chance-says" aria-live="polite">{last ? <><b>{came} of {TRIES}</b>{rounds.length > 1 ? <span>{all.filter(Boolean).length} of {all.length} in all, {Math.round((all.filter(Boolean).length / all.length) * 100)}%</span> : null}</> : null}</p>
    </div>
  )
}

export function Fraction({ balls, counts, says, label }: { balls: Balls; counts: readonly number[]; says: string; label: string }) {
  const all = counts.reduce((sum, many) => sum + many, 0)
  return (
    <div className="sx-fraction">
      <p aria-hidden="true">
        <span className="sx-fraction-parts"><b {...colourOf(balls.won.label, balls.won.of)}>{counts[0]}</b><b>{all}</b></span>
        <span className="sx-fraction-same">{says}</span>
      </p>
      <span className="sx-fraction-name"><Rich text={label} /></span>
    </div>
  )
}
