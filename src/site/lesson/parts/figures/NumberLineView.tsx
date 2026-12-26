import { useState } from 'react'
import { landingInWords, lands, lineInWords, sayNumber, standsOn, walkOn, type NumberLine, type Said, type SaidOne, type Walk } from '@syntax-platform/course'
import type { AnswerLook } from '../../../course/pageTypes'
import type { TileLook } from '../core/AnswerTile'
import { usePicking } from '../choose-many/pick'
import { Line, where, type Block, type Marked } from './line/Line'
import { blockOf, LEAST } from './line/stand'
import './number-line.css'

/** The narrowest and the widest a line is drawn, and the lowest it stands. */
const PHONE = 248, DESK = 630, TALL = 200

/** A number line. A length that is asked for is a gap over it, and a checked answer is laid into the gap, step by step, as a
    piece of its own length. A sum is a piece for each number, end to end. A place between two others is a piece to each. A place that is asked for is a piece on the line itself, and so is a checked answer, where it truly stands. Where the places are the answers, they are what is pressed. */
export function NumberLineView({ line, said, look, missed = [] }: { line: NumberLine; said: Said; look: AnswerLook; missed?: readonly SaidOne[] }) {
  const picking = usePicking('line')
  const { low, high, step, marks, hop, spot, sum, numbers, upright } = line
  const part = (value: number) => (value - low) / (high - low)
  const landed = look === 'asking' ? null : lands(line, said)
  const now = landed === null ? null : { said, landed, look, pieces: (walkOn(line, said)?.pieces ?? []).filter(piece => piece.from !== piece.to || said === 0) }
  // The last piece stays until it has faded, and a page that is opened again already answered holds still.
  const [last, setLast] = useState(now)
  const [still] = useState(look !== 'asking')
  if (now && (now.said !== last?.said || now.look !== last.look)) setLast(now)
  const drawn = now ?? last

  const onLine = (p: number) => Math.max(0, Math.min(1, p))
  /** The end of the line that an answer runs over. */
  const offAt = (...ends: number[]) => (ends.some(at => at > high) ? 'high' : ends.some(at => at < low) ? 'low' : undefined)
  const span = (from: number, to: number) => {
    const [a, b] = [part(from), part(to)].sort((one, two) => one - two).map(onLine) as [number, number]
    return where({ '--p': a, '--w': b - a })
  }
  const between = spot?.between
  const asked = hop ?? between ?? (sum === undefined ? null : { from: 0, to: sum })
  const sizeOf = ({ from, to }: Walk['pieces'][number]) => Math.abs(Number((to - from).toPrecision(12)))
  const goesBack = ({ from, to }: Walk['pieces'][number]) => !!asked && (to - from) * (asked.to - asked.from) < 0
  /** Whether a number is wider than its piece: on every screen, or only on a phone. One that is partly taken back has no middle to write in. */
  const over = (piece: Walk['pieces'][number]) => {
    const middle = (piece.from + piece.to) / 2
    if (drawn!.pieces.some(one => !hop && goesBack(one) && one !== piece && Math.min(one.from, one.to) <= middle + step && Math.max(one.from, one.to) >= middle - step)) return 'back'
    const wide = Math.abs(part(piece.to) - part(piece.from)), letters = sayNumber(sizeOf(piece)).length
    return wide * DESK < letters * 38 + 18 ? 'all' : wide * PHONE < letters * 24 + 14 ? 'phone' : undefined
  }
  /** A piece is laid step by step from where it starts. More steps than can be followed are laid as ten. */
  const stepsOf = (size: number) => {
    const whole = size / step, few = whole <= 20
    const count = few ? Math.ceil(whole - 1e-9) : 10
    return Array.from({ length: count }, (_, i) => ({ at: i / (few ? whole : 10), wide: Math.min(1, few ? whole - i : 1) / (few ? whole : 10), few }))
  }
  const long = drawn?.pieces.reduce((all, piece) => all + sizeOf(piece), 0) || 1
  if (picking) {
    const { on, asked: named, part: right } = picking.placed
    const looks = on.places.map((_, i) => picking.look(i))
    const over = looks.includes('right') || looks.includes('shown')
    return (
      <figure className="sx-line" data-testid="number-line" data-look={look} data-still={still || undefined}>
        <span className="sx-line-words" role="img" aria-label={lineInWords({ ...line, low: on.low, high: on.high })} />
        <Line low={on.low} high={on.high} step={step} only={numbers} part={over ? right : null}
          marks={[...marks.filter(({ at }) => !named.includes(at)), ...named.map(at => ({ ...marks.find(mark => mark.at === at), at, bar: true as const }))]}
          blocks={on.places.map((at, i) => ({ at, says: on.texts[i]!, look: looks[i], answer: picking.part(i) }))} />
      </figure>
    )
  }
  // With nothing asked on the line its places have their names, and a checked answer marks the ones it says.
  const open = !asked && !spot
  const placed = look === 'asking' ? null : standsOn(line, said)
  const wrong = missed.length ? standsOn(line, missed)?.stands.map(({ at }) => at) ?? [] : []
  /** An order is a walk from place to place, which turns back where it is wrong, so its places stay as they are until it is right. */
  const placeLook = (at: number): TileLook | undefined => {
    if (!placed?.stands.some(stand => stand.at === at)) return undefined
    if (look !== 'again') return look as TileLook
    return placed.inTurn ? undefined : missed.length && !wrong.includes(at) ? 'picked' : missed.length || typeof said === 'string' ? 'again' : 'picked'
  }
  const turns = placed?.inTurn ? placed.stands.slice(1).map((stand, i) => ({ from: part(placed.stands[i]!.at), to: part(stand.at), wrong: placed.against.includes(i) })) : []
  const ends = hop ?? between
  const answered = now?.look as TileLook | undefined
  const stands: Marked[] = open
    ? [...marks, ...(placed?.stands ?? []).filter(({ at }) => !marks.some(mark => mark.at === at))].map(({ at, name }) => ({ at, name, look: placeLook(at) }))
    : [...marks, ...[...ends ? [ends.from, ends.to] : [], ...sum === undefined ? [] : [0]].filter(at => !marks.some(mark => mark.at === at)).map(at => ({ at }))]
  if (now && sum !== undefined && !stands.some(({ at }) => at === sum)) stands.push({ at: sum, look: 'asked' })
  if (now && between && now.landed >= low && now.landed <= high) stands.push({ at: now.landed, look: answered })
  // The place asked for, and the answer where it stands. Where the two would touch, only the answer is there.
  const blocks: Block[] = []
  if (spot && !between) {
    const at = drawn && (now ? Math.max(low, Math.min(high, drawn.landed)) : null)
    if (at !== null) blocks.push({ at, says: sayNumber(drawn!.landed), look: answered })
    if (spot.shown && (at === null || Math.abs(part(at) - part(spot.at)) * PHONE > blockOf(blocks[0]!.says) / 2 + 16)) blocks.push({ at: spot.at, says: '?', look: 'asked' })
  }

  return (
    <figure className="sx-line" data-testid="number-line" data-look={asked && !now ? 'asking' : look} data-still={still || undefined} data-open={open || undefined}>
      <span className="sx-line-words" role="img" aria-label={lineInWords(line)} />
      <span className="sx-line-words" role="status">{look === 'asking' ? '' : landingInWords(line, said)}</span>
      <Line low={low} high={high} step={step} marks={stands} blocks={blocks} only={numbers} hidden={spot?.shown ? spot.at : undefined} up={upright} end={now && (between || !asked) ? offAt(now.landed) : undefined} above={turns.length ? (
        <div className="sx-line-turns" key={look} data-look={look}>
          {turns.map(({ from, to, wrong }, i) => <i key={i} data-wrong={wrong || undefined} data-back={to < from || undefined} style={where({ '--p': Math.min(from, to), '--w': Math.abs(to - from), '--turn': i })} />)}
        </div>
      ) : null}>
        {asked ? (
          <>
            <div className="sx-line-gap" style={span(asked.from, asked.to)}>{between ? null : <b>{sum === undefined ? '?' : sayNumber(sum)}</b>}</div>
            {drawn ? (
              <div className="sx-line-laid" key={`${drawn.said} ${drawn.look}`} data-look={drawn.look} data-gone={now ? undefined : ''}>
                {drawn.pieces.map((piece, n) => {
                  const size = sizeOf(piece)
                  const before = drawn.pieces.slice(0, n).reduce((all, one) => all + sizeOf(one), 0) / long
                  const away = !hop && goesBack(piece)
                  return (
                    <div key={n} className="sx-line-piece" data-none={size === 0 || undefined} data-away={away || undefined} data-over={over(piece)} data-off={offAt(piece.from, piece.to)} data-low={Math.abs(part(piece.to) - part(piece.from)) * TALL < 30 || undefined} data-beside={hop ? piece.to < piece.from ? 'left' : 'right' : undefined} style={{ ...span(piece.from, piece.to), ...where({ '--ends': before + size / long * (1 - 1 / Math.max(1, stepsOf(size).length)) }) }}>
                      <span className="sx-line-steps" data-back={piece.to < piece.from || undefined}>
                        {stepsOf(size).map(({ at, wide, few }, i, all) => <i key={i} data-first={i === 0 || !few || undefined} style={where({ '--at': at, '--wide': wide, '--late': before + i / all.length * size / long })} />)}
                      </span>
                      <b>{away && sum !== undefined ? '−' : n && over(piece) === 'back' ? '+' : ''}{hop ? sayNumber(drawn.said as number) : sayNumber(size)}</b>
                    </div>
                  )
                })}
              </div>
            ) : null}
          </>
        ) : null}
      </Line>
    </figure>
  )
}
