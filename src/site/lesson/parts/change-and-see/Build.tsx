// A number as a solid thing: its parts stand on each other, each in the colour of the control it belongs to, up to the
// line of the goal. What is still missing is an empty outline.
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { sayValue } from '@syntax-platform/course'
import { Rich } from '../core/Rich'
import { isAt, partOf, type Drawn, type Mark } from './drawn'
import type { Part } from './parts'
import './build.css'

/** A name beside the pieces needs this much height. */
const LINE = 30
/** Words fit into an outline of this height. */
const ROOM = 34
/** Under this much of the height a goal lies where the sum stands. */
const LOW = 0.34

interface Said { id: string; at: number; tint: string; name: string; says: string }

/** Names as near to their pieces as they can be, none over another and none under the line. */
export function apart(said: readonly Said[], high: number, line: number | null): (Said & { y: number })[] {
  const over = line === null ? [] : said.filter(one => one.at * high > line)
  return [...row(said.filter(one => !over.includes(one)), LINE / 2, (line ?? high) - LINE / 2 - (line === null ? 0 : 3)), ...row(over, (line ?? 0) + LINE / 2 + 3, Infinity)]
  function row(some: readonly Said[], low: number, top: number) {
    const all = [...some].sort((a, b) => a.at - b.at).map(one => ({ ...one, y: Math.max(low, Math.min(top, one.at * high)) }))
    // Closer together where the picture is low, before one stands under the ground.
    const each = Math.min(LINE, (top - low) / Math.max(1, all.length - 1))
    for (let i = 1; i < all.length; i += 1) all[i]!.y = Math.max(all[i]!.y, all[i - 1]!.y + each)
    let most = top
    for (const one of [...all].reverse()) { one.y = Math.min(one.y, most); most = one.y - each }
    return all
  }
}

/** How wide a letter of our type is, for its height. */
const LETTER = 0.56
const readAt = (wide: number) => (wide < 480 ? 17 : 20)
/** The tower stands in the middle, and gives way to long words and large numbers at its sides. Where a name would take too much it is left out: its slider has the same colour. */
export function roomFor(wide: number, letters: { sum: number; line: number; named: number; size: number }) {
  const read = readAt(wide)
  const [most, large] = wide < 480 ? [132, 34] : [260, 46]
  const middle = (wide - Math.min(most, wide * 0.42)) / 2
  const sum = Math.min(large, Math.round((wide * 0.3) / (letters.sum * LETTER)))
  const left = Math.max(middle, letters.sum * LETTER * sum + 14, letters.line ? letters.line * LETTER * read + 34 : 0)
  const says = (many: number) => (many ? many * LETTER * read + 24 : 0)
  const short = says(letters.named) > wide * 0.4
  return { sum, left: Math.round(left), right: Math.round(Math.max(middle, says(short ? letters.size : letters.named))), short }
}

export const tintOf = (control: number | null) => (control === null ? 'given' : String(control % 5))

export function Build({ drawn, value, parts, marks, covered, there }: {
  drawn: Drawn; value: number; parts: readonly Part[]; marks: readonly (Mark & { met?: boolean })[]; covered: boolean
  /** The learner has just brought it to the line. */
  there: boolean
}) {
  const room = useRef<HTMLDivElement>(null)
  const [{ high, wide }, setSize] = useState({ high: 340, wide: 720 })
  useLayoutEffect(() => {
    const now = room.current
    if (!now) return
    const measure = () => setSize(size => { const next = { high: now.clientHeight || 340, wide: now.clientWidth || 720 }; return next.high === size.high && next.wide === size.wide ? size : next })
    measure()
    if (typeof ResizeObserver !== 'function') return
    const seen = new ResizeObserver(measure)
    seen.observe(now)
    return () => seen.disconnect()
  }, [])
  const at = (amount: number) => partOf(drawn, amount)
  const say = (amount: number) => sayValue(amount, drawn.unit)
  // One that is not there has no height and stays on the page, so that it grows out of the one under it.
  const stands = covered ? parts.map(part => ({ ...part, size: 0 })) : parts
  let foot = 0
  const pieces = stands.map(part => { const from = foot; foot += part.size; return { ...part, from, to: foot } })
  const goal = marks.some(mark => !mark.asks && isAt(mark, value)) ? undefined : marks.find(mark => mark.asks !== '<' && mark.at > value) ?? marks.find(mark => mark.asks !== '>' && mark.at < value)
  const off = covered || !goal ? 0 : goal.at - value
  const missing = `${say(Math.abs(off))} ${off > 0 ? 'to go' : 'too much'}`
  const named = pieces.length > 1
  const { sum, left, right, short } = roomFor(wide, {
    sum: Math.max(say(value).length, say(Math.ceil(drawn.high)).length),
    line: Math.max(0, ...marks.map(mark => mark.says.length)),
    named: named ? Math.max(...pieces.map(piece => piece.label.length + say(piece.most).length)) : 0,
    size: named ? Math.max(...pieces.map(piece => say(piece.most).length)) : 0,
  })
  const tower = wide - left - right
  /** The words stand in the outline, or on top of all where it has no room for them. */
  const fits = missing.length * LETTER * readAt(wide) < tower - 8
  const inside = off > 0 && fits && (at(goal!.at) - at(value)) * high >= ROOM
  const wordsAt = off ? (inside ? (at(goal!.at) + at(value)) / 2 : Math.max(at(value), at(goal!.at))) * high : 0
  const outline = Math.max(0, ...marks.filter(mark => mark.asks !== '<').map(mark => at(mark.at)))
  const beside = !covered && pieces.length > 1 ? apart(pieces.filter(piece => piece.size > 0).map(piece => ({ id: tintOf(piece.of), at: (at(piece.from) + at(piece.to)) / 2, tint: tintOf(piece.of), name: piece.label, says: say(piece.size) })), high, marks.length === 1 ? at(marks[0]!.at) * high : null) : []
  return (
    <div ref={room} className="sx-build" style={{ '--left': `${left}px`, '--right': `${right}px` } as CSSProperties} aria-hidden="true">
      <p className="sx-build-sum" data-over={marks.some(mark => at(mark.at) < LOW) || undefined}>
        <b style={{ fontSize: sum }}>{covered ? '?' : say(value)}</b>
        <span><Rich text={drawn.label} /></span>
      </p>
      <div className="sx-build-tower">
        {/* It stands from the ground up behind the pieces, so what is seen of it is what is missing. */}
        {outline ? <span className="sx-build-gap" style={{ height: `${outline * 100}%` }} /> : null}
        {off ? <b key={String(inside)} className="sx-build-off" data-on-top={!inside || undefined} style={{ transform: `translate(${fits ? '-50%' : `${-tower / 2}px`}, ${-wordsAt}px)` }}><span>{missing}</span></b> : null}
        <span className="sx-build-pieces">
          {/* The lower one lies over the foot of the one on it, so each piece only ever slides. */}
          {pieces.map((piece, i) => (
            <span key={piece.of ?? 'given'} className="sx-build-piece" data-none={piece.size > 0 ? undefined : ''} data-tint={tintOf(piece.of)} style={{ zIndex: pieces.length - i, transform: `translateY(${(1 - at(piece.to)) * 100}%)` } as CSSProperties}>
              <i style={{ transform: `translateY(${Math.max(0, high * (at(piece.to) - at(piece.from)) - 6)}px)` }} />
            </span>
          ))}
        </span>
      </div>
      {marks.map(mark => <span key={mark.says} className="sx-build-goal" data-met={mark.met} data-there={there || undefined} data-side={mark.side} style={{ bottom: `${at(mark.at) * 100}%` }}><b>{mark.says}</b></span>)}
      {beside.map(one => <p key={one.id} className="sx-build-name" data-tint={one.tint} style={{ transform: `translateY(${-one.y}px)` }}>{short ? null : <span><Rich text={one.name} /></span>}<b>{one.says}</b></p>)}
    </div>
  )
}
