// One result, standing on the page: what it is drawn as, how much it is, and its name under it.
import { useRef, type CSSProperties, type ReactNode } from 'react'
import { useSway, type Feel } from '../core/useSway'
import { Rich } from '../core/Rich'
import { Lamp } from './Lamp'
import { partOf, type Drawn, type Mark } from './drawn'

interface Shown extends Mark { met?: boolean }

const STIFF: Feel = [420, 30]
const WATER: Feel = [190, 17]
const NEEDLE: Feel = [210, 14]
/** A meter's needle goes this far, from end to end, in degrees. */
const TURN = 240

export function Thing({ drawn, value, says, covered, tint, of, best, level, met, children }: {
  drawn: Drawn; value: number | boolean | string; says: string; covered: boolean
  /** Its place among them, which gives it its colour, and how many there are. */
  tint: number; of: number
  /** The best the learner has reached on this page, when that is what is asked for. */
  best?: Mark; level: boolean
  /** Once it is checked: whether each part of the goal is met. */
  met?: (at: number) => boolean; children?: ReactNode
}) {
  const { look } = drawn
  const number = typeof value === 'number' && !covered ? value : Math.max(0, drawn.low)
  const marks: Shown[] = best && !covered ? [best] : drawn.marks.map(mark => ({ ...mark, met: met?.(mark.at) }))
  return (
    <div className="sx-see-thing" data-look={look} data-result={drawn.name} data-covered={covered || undefined} style={{ '--tint': `var(--see-${tint % 5})` } as CSSProperties}>
      <div className="sx-see-box">
        {look === 'lamp' || look === 'glow' ? <Lamp lit={value === true || look === 'glow'} glow={look === 'glow' ? Math.max(0, partOf(drawn, number)) : undefined} covered={covered} />
          : look === 'words' ? <span className="sx-see-word" key={String(covered || value)}>{covered ? '?' : <Rich text={String(value)} />}</span>
          : look === 'meter' ? <Meter drawn={drawn} number={number} marks={marks} />
          : look === 'area' ? <Area drawn={drawn} number={number} marks={marks} />
          : <Standing drawn={covered ? { ...drawn, one: undefined } : drawn} number={number} marks={marks} level={level && !covered ? tint : undefined} of={of} />}
      </div>
      <p className="sx-see-foot">
        {look === 'words' || look === 'lamp' ? null : <b className="sx-see-value">{says}</b>}
        <span className="sx-see-name"><Rich text={drawn.label} /></span>
        {children}
      </p>
    </div>
  )
}

/** A column, a glass, a pile of coins, a part of a whole or a thermometer: one tall thing that is filled from the ground. */
function Standing({ drawn, number, marks, level, of }: { drawn: Drawn; number: number; marks: Shown[]; level: number | undefined; of: number }) {
  const up = useRef<HTMLElement>(null)
  const down = useRef<HTMLElement>(null)
  const line = useRef<HTMLElement>(null)
  const { look, low, high, one } = drawn
  const heat = look === 'heat'
  const ground = heat ? 0 : partOf(drawn, 0)
  useSway(partOf(drawn, number), look === 'glass' ? WATER : STIFF, (at, speed) => {
    const over = Math.max(0, at - ground) / (1 - ground || 1)
    // Water leans while it moves.
    const lean = look === 'glass' ? Math.max(-5, Math.min(5, speed * 2.4)) : 0
    if (up.current) up.current.style.transform = `translateY(${(1 - over) * 100}%) rotate(${lean}deg)`
    if (down.current) down.current.style.transform = `translateY(${-(1 - Math.max(0, ground - at) / ground) * 100}%)`
    if (line.current) line.current.style.transform = `translateY(${(1 - at) * 100}%)`
  })
  return (
    <div className="sx-see-stand" aria-hidden="true" style={{ '--ground': ground, '--ones': one ? (high - low) / one : 1 } as CSSProperties} data-ones={one ? '' : undefined}>
      <span className="sx-see-body">
        <span className="sx-see-up"><i ref={up} /></span>
        {ground > 0 ? <span className="sx-see-down"><i ref={down} /></span> : null}
      </span>
      {heat ? <span className="sx-see-bulb" /> : null}
      {level !== undefined ? <span className="sx-see-level" style={{ '--nth': level, '--of': of } as CSSProperties}><i ref={line} /></span> : null}
      {marks.map(mark => <Line key={mark.says} mark={mark} at={partOf(drawn, mark.at)} />)}
    </div>
  )
}

/** So much ground: a square of just that size, beside squares of the same scale. */
function Area({ drawn, number, marks }: { drawn: Drawn; number: number; marks: Shown[] }) {
  const square = useRef<HTMLElement>(null)
  useSway(Math.sqrt(partOf(drawn, number)), STIFF, at => { if (square.current) square.current.style.transform = `scale(${Math.max(0, at)})` })
  return (
    <span className="sx-see-area" aria-hidden="true">
      <i ref={square} />
      {marks.map(mark => <span key={mark.says} className="sx-see-plot" data-met={mark.met} style={{ width: `${Math.sqrt(partOf(drawn, mark.at)) * 100}%` }}><b>{mark.says}</b></span>)}
    </span>
  )
}

function Line({ mark, at }: { mark: Shown; at: number }) {
  return <span className="sx-see-mark" data-met={mark.met} data-side={mark.side} style={{ bottom: `${at * 100}%` }}><b>{mark.says}</b></span>
}

const point = (part: number, r: number) => {
  const turn = ((part - 0.5) * TURN * Math.PI) / 180
  return [100 + r * Math.sin(turn), 100 - r * Math.cos(turn)].map(n => n.toFixed(2)).join(' ')
}
const arc = (from: number, to: number, r: number) => `M${point(from, r)}A${r} ${r} 0 ${(to - from) * TURN > 180 ? 1 : 0} 1 ${point(to, r)}`

function Meter({ drawn, number, marks }: { drawn: Drawn; number: number; marks: Shown[] }) {
  const needle = useRef<SVGGElement>(null)
  useSway(partOf(drawn, number), NEEDLE, at => {
    if (needle.current) needle.current.style.transform = `rotate(${(Math.max(-0.03, Math.min(1.03, at)) - 0.5) * TURN}deg)`
  })
  const on = marks.map(mark => partOf(drawn, mark.at))
  return (
    <span className="sx-see-meter" aria-hidden="true">
      <svg viewBox="8 6 184 158" preserveAspectRatio="xMidYMax">
        <path className="sx-see-arc" d={arc(0, 1, 82)} />
        {/* What the goal allows, on the arc itself. */}
        {on.map(at => <path key={at} className="sx-see-notch" d={`M${point(at, 70)}L${point(at, 94)}`} />)}
        {Array.from({ length: 11 }, (_, i) => <path key={i} className="sx-see-tick" d={`M${point(i / 10, i % 5 ? 64 : 60)}L${point(i / 10, 68)}`} />)}
        <g ref={needle} className="sx-see-needle"><path d="M95.5 100L98.6 36a1.4 1.4 0 0 1 2.8 0L104.500 100Z" /></g>
        <circle className="sx-see-hub" cx="100" cy="100" r="11" />
      </svg>
      {marks.length ? <b className="sx-see-says" data-met={marks[0]!.met === undefined ? undefined : marks.every(mark => mark.met)}>{marks.map(mark => mark.says).join(', ')}</b> : null}
    </span>
  )
}
