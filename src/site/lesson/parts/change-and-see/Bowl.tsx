// A chance as the balls it is drawn from: so many of one colour among all in the bowl. Under it one scale is used twice,
// for the chance itself and for twenty balls that were really drawn, so that luck is seen beside it.
import { useState, type CSSProperties } from 'react'
import { TRIES } from '@syntax-platform/course'
import { Rich } from '../core/Rich'
import type { Balls } from './parts'
import type { Mark } from './drawn'
import { pileOf, type Spot } from './pile'
import { change, pour } from './poured'
import { signFor } from './sums'
import { shareOf, type Round } from './Tries'
import { tintOf } from './Build'
import './bowl.css'

/** Where the opening of the bowl is, over its middle, when its radius is 1. */
const BRIM = -0.45
/** Where a ball is seen first and last, over the opening. */
const OVER = -0.78
const COLOURS = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'violet', 'pink', 'black', 'white', 'grey', 'gray', 'brown'] as const
/** A ball that is called red is red. */
const calledOf = (label: string) => COLOURS.find(colour => new RegExp(`\\b${colour}\\b`, 'i').test(label))
export const colourOf = (label: string, of: number | null) => ({ 'data-tint': tintOf(of), 'data-colour': calledOf(label) })

const Ball = () => (
  <svg viewBox="-1 -1 2 2" aria-hidden="true">
    <circle className="sx-ball-side" r=".97" />
    <circle className="sx-ball-face" cy="-.09" r=".88" />
    <ellipse className="sx-ball-shine" cx="-.3" cy="-.5" rx=".24" ry=".13" transform="rotate(-28 -.3 -.5)" />
  </svg>
)

const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((one, i) => one === b[i])

export function Bowl({ balls, counts }: { balls: Balls; counts: readonly number[] }) {
  const kinds = [balls.won, ...balls.others]
  const { r, spots } = pileOf(balls.most, BRIM - 0.04)
  const [seen, setSeen] = useState(() => ({ counts, poured: pour(counts) }))
  const { poured } = seen
  /** Those that were in it from the start did not fall in. */
  const [first] = useState(poured.next)
  if (!same(seen.counts, counts)) setSeen({ counts, poured: change(poured, counts, spots) })
  const rim = Math.sqrt(1 - BRIM * BRIM)
  const glass = `M${-rim} ${BRIM}A1 1 0 1 0 ${rim} ${BRIM}`
  /** Everything is told in balls, so that it is right at every size of the bowl. */
  const inBalls = (length: number) => `${((length / (2 * r)) * 100).toFixed(1)}%`
  const at = (spot: Spot, turn: number) => ({ '--x': inBalls(spot.x), '--y': inBalls(spot.y), '--fall': inBalls(OVER - spot.y), '--roll': inBalls(spot.x * -0.35), '--turn': turn }) as CSSProperties
  const colour = (kind: number) => colourOf(kinds[kind]!.label, kinds[kind]!.of)
  return (
    <div className="sx-bowl-room" aria-hidden="true">
      <div className="sx-bowl" style={{ '--ball': r } as CSSProperties}>
        <svg viewBox="-1.05 -0.6 2.1 1.78">
          <path className="sx-bowl-foot" d="M-.34 .93H.34L.42 1.1A.05 .05 0 0 1 .37 1.16H-.37A.05 .05 0 0 1 -.42 1.1Z" />
          <path className="sx-bowl-back" d={`${glass}A${rim} .1 0 0 0 ${-rim} ${BRIM}Z`} />
          <path className="sx-bowl-lip" d={`M${-rim} ${BRIM}A${rim} .1 0 0 1 ${rim} ${BRIM}`} />
          <path className="sx-bowl-shine" d="M-.86 -.12A.87 .87 0 0 0 -.62 .6" />
        </svg>
        {/* In the order they came, so that the page keeps each one and only its place changes. */}
        {poured.lying.map((ball, place) => ({ ...ball, place })).sort((a, b) => a.id - b.id).map(({ id, kind, place }) => {
          const turn = poured.came.indexOf(id)
          return <span key={id} className="sx-ball" {...colour(kind)} data-new={id >= first ? '' : undefined} style={at(spots[place]!, Math.max(0, turn))}><i><Ball /></i></span>
        })}
        {poured.gone.map(({ id, kind, from }, turn) => <span key={`gone ${id}`} className="sx-ball" data-gone="" {...colour(kind)} style={at(spots[from]!, turn)}><i><Ball /></i></span>)}
        <svg viewBox="-1.05 -0.6 2.1 1.78">
          <path className="sx-bowl-glass" d={glass} />
          <path className="sx-bowl-lip" d={`M${-rim} ${BRIM}A${rim} .1 0 0 0 ${rim} ${BRIM}`} />
        </svg>
      </div>
    </div>
  )
}

/** A name in the middle of a sentence. */
const inSentence = (label: string) => (/^[A-Z][a-z]/.test(label) ? label[0]!.toLowerCase() + label.slice(1) : label)
const cameOf = (tries: readonly boolean[]) => tries.filter(Boolean).length

/** The chance along one line, and the balls that were drawn along the same. */
export function Chance({ chance, balls, marks, rounds, there }: { chance: number; balls: Balls; marks: readonly (Mark & { met?: boolean })[]; rounds: readonly Round[]; there: boolean }) {
  const won = colourOf(balls.won.label, balls.won.of)
  const other = colourOf(balls.others[0]?.label ?? '', balls.others[0]?.of ?? null)
  const last = rounds.at(-1)
  const all = rounds.flatMap(round => round.tries)
  /** The drawn ones gather at the two ends, each under its own part of the line. */
  const sorted = last ? [...last.tries.keys()].sort((a, b) => Number(last.tries[b]) - Number(last.tries[a]) || a - b) : []
  return (
    <div className="sx-chance" style={{ '--chance': chance } as CSSProperties}>
      <div className="sx-chance-line" aria-hidden="true">
        <span className="sx-chance-bar">
          <i {...other} />
          <i {...won} data-won="" />
        </span>
        {marks.map(mark => <span key={mark.says} className="sx-chance-goal" data-met={mark.met} data-there={there || undefined} style={{ left: `${mark.at}%` }}><b>{mark.says}</b></span>)}
      </div>
      <span className="sx-chance-row" aria-hidden="true" style={last ? { '--from-x': `${last.from.x}px`, '--from-y': `${last.from.y}px` } as CSSProperties : undefined}>
        {Array.from({ length: TRIES }, (_, place) => (
          <span key={place}>
            {last ? <i key={rounds.length} {...(last.tries[sorted[place]!] ? won : other)} style={{ '--turn': sorted[place], '--place': place } as CSSProperties}><Ball /></i> : null}
          </span>
        ))}
      </span>
      <p className="sx-chance-says" aria-live="polite">
        {last ? <span key={rounds.length}><b {...won}>{cameOf(last.tries)}</b> of {TRIES} {balls.won.label ? <>were <Rich text={inSentence(balls.won.label)} /></> : 'came up'}</span> : null}
        {rounds.length > 1 ? <small key={`all ${rounds.length}`}>{cameOf(all)} of {all.length} in all, {shareOf(cameOf(all), all.length)}</small> : null}
      </p>
    </div>
  )
}

export function Fraction({ balls, counts, value, says, label }: { balls: Balls; counts: readonly number[]; value: number; says: string; label: string }) {
  const all = counts.reduce((sum, many) => sum + many, 0)
  return (
    <div className="sx-fraction" data-long={balls.letters > 6 || undefined}>
      <p aria-hidden="true">
        <span className="sx-fraction-parts"><b {...colourOf(balls.won.label, balls.won.of)}>{counts[0]}</b><b>{all}</b></span>
        <span className="sx-fraction-same"><i>{signFor(value)}</i> {says}</span>
      </p>
      <span className="sx-fraction-name"><Rich text={label} /></span>
    </div>
  )
}
