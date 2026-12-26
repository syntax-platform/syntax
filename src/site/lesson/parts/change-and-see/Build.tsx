// A number as a solid thing: its parts stand on each other, each in the colour of the control it belongs to, up to the
// line of the goal. What is still missing is an empty outline.
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { sayValue } from '@syntax-platform/course'
import { Rich } from '../core/Rich'
import { partOf, type Drawn, type Mark } from './drawn'
import type { Part } from './parts'
import './build.css'

/** A name beside the pieces needs this much height. */
const LINE = 30
/** Words fit into an outline of this height. */
const ROOM = 34
/** Under this much of the height a goal lies where the sum stands. */
const LOW = 0.34

interface Said { id: string; at: number; tint: string; name: string; says: string }

/** Names as near to their pieces as they can be, none over another. */
function apart(said: Said[], high: number): (Said & { y: number })[] {
  const all = [...said].sort((a, b) => a.at - b.at).map(one => ({ ...one, y: Math.max(LINE / 2, Math.min(high - LINE / 2, one.at * high)) }))
  for (let i = 1; i < all.length; i += 1) all[i]!.y = Math.max(all[i]!.y, all[i - 1]!.y + LINE)
  let top = high - LINE / 2
  for (const one of [...all].reverse()) { one.y = Math.min(one.y, top); top = one.y - LINE }
  return all
}

export const tintOf = (control: number | null) => (control === null ? 'given' : String(control % 5))

export function Build({ drawn, value, parts, marks, covered, alone }: {
  drawn: Drawn; value: number; parts: readonly Part[]; marks: readonly (Mark & { met?: boolean })[]; covered: boolean
  /** It has the page to itself, so names stand beside it. */
  alone: boolean
}) {
  const room = useRef<HTMLDivElement>(null)
  const [high, setHigh] = useState(340)
  useLayoutEffect(() => {
    const now = room.current
    if (!now) return
    setHigh(now.clientHeight || 340)
    if (typeof ResizeObserver !== 'function') return
    const seen = new ResizeObserver(() => setHigh(now.clientHeight || 340))
    seen.observe(now)
    return () => seen.disconnect()
  }, [])
  const at = (amount: number) => partOf(drawn, amount)
  const say = (amount: number) => sayValue(amount, drawn.unit)
  const stands = covered ? [] : parts.filter(part => part.size > 0)
  let foot = 0
  const pieces = stands.map(part => { const from = foot; foot += part.size; return { ...part, from, to: foot } })
  const goal = marks.find(mark => mark.asks !== '<' && mark.at > value) ?? marks.find(mark => mark.asks !== '>' && mark.at < value)
  const off = covered || !goal ? 0 : goal.at - value
  const gap = off > 0 ? { from: value, to: goal!.at } : null
  const inside = gap !== null && (at(gap.to) - at(gap.from)) * high >= ROOM
  const missing = `${say(Math.abs(off))} ${off > 0 ? 'to go' : 'too much'}`
  const beside = alone && pieces.length > 1 ? apart(pieces.map(piece => ({ id: tintOf(piece.of), at: (at(piece.from) + at(piece.to)) / 2, tint: tintOf(piece.of), name: piece.label, says: say(piece.size) })), high) : []
  return (
    <div ref={room} className="sx-build" data-alone={alone || undefined} aria-hidden="true">
      {alone ? (
        <p className="sx-build-sum" data-over={marks.some(mark => at(mark.at) < LOW) || undefined}>
          <b>{covered ? '?' : say(value)}</b>
          <span><Rich text={drawn.label} /></span>
        </p>
      ) : null}
      <div className="sx-build-tower">
        {covered && marks.length ? <span className="sx-build-gap" style={{ bottom: 0, height: `${at(marks[0]!.at) * 100}%` }} /> : null}
        {gap ? <span className="sx-build-gap" style={{ bottom: `${at(gap.from) * 100}%`, height: `${(at(gap.to) - at(gap.from)) * 100}%` }}>{inside ? <b>{missing}</b> : null}</span> : null}
        {/* No room for the words in it: then they stand on top. */}
        {off && !inside ? <b className="sx-build-off" style={{ bottom: `${Math.max(at(value), at(goal!.at)) * 100}%` }}>{missing}</b> : null}
        <span className="sx-build-pieces">
          {/* The lower one lies over the foot of the one on it, so each piece only ever slides. */}
          {pieces.map((piece, i) => (
            <span key={piece.of ?? 'given'} className="sx-build-piece" data-tint={tintOf(piece.of)} style={{ zIndex: pieces.length - i, transform: `translateY(${(1 - at(piece.to)) * 100}%)` } as CSSProperties}>
              <i style={{ transform: `translateY(${Math.max(0, high * (at(piece.to) - at(piece.from)) - (i ? 6 : 6))}px)` }} />
            </span>
          ))}
        </span>
      </div>
      {marks.map(mark => <span key={mark.says} className="sx-build-goal" data-met={mark.met} data-side={mark.side} style={{ bottom: `${at(mark.at) * 100}%` }}><b>{mark.says}</b></span>)}
      {beside.map(one => <p key={one.id} className="sx-build-name" data-tint={one.tint} style={{ transform: `translateY(${-one.y}px)` }}><span><Rich text={one.name} /></span><b>{one.says}</b></p>)}
    </div>
  )
}
