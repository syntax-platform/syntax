import { useState } from 'react'
import { landingInWords, lands, lineInWords, sayNumber, standsOn, walkOn, type NumberLine, type Said, type SaidOne, type Walk } from '@syntax-platform/course'
import type { AnswerLook } from '../../../course/pageTypes'
import { DESK, PHONE, Ruler, TALL, where, type Place } from './Ruler'
import './number-line.css'

/** A number line. A length that is asked for is a gap over it, and a checked answer is laid into the gap, step by step, as a
    piece of its own length. A sum is a piece for each number, end to end. A place between two others is a piece to each. A place that is asked for is a pin, and a checked answer is a pin of its own where it truly stands. */
export function NumberLineView({ line, said, look, missed = [] }: { line: NumberLine; said: Said; look: AnswerLook; missed?: readonly SaidOne[] }) {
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
  const goesPast = (at: number) => !!asked && (at - asked.to) * (asked.to - asked.from) > 0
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
  // With nothing asked on the line, its names stand over it on flags, and a checked answer fills in the places it says.
  const open = !asked && !spot
  const placed = look === 'asking' ? null : standsOn(line, said)
  const wrong = missed.length ? standsOn(line, missed)?.stands.map(({ at }) => at) ?? [] : []
  const flags = open ? [...marks, ...(placed?.stands ?? []).filter(({ at }) => !marks.some(mark => mark.at === at))]
    .sort((a, b) => a.at - b.at)
    .map(({ at, name }) => ({ at, name: name ?? '', number: sayNumber(at), p: part(at), row: 0, rowWide: 0 })) : []
  // Where two names would touch, on a phone or on every screen, the second stands lower.
  for (const [row, wide, letter, edge] of [['row', PHONE, 4.6, 12], ['rowWide', DESK, 6.3, 26]] as const) flags.forEach((flag, i) => {
    const before = flags[i - 1]
    if (before && before[row] === 0 && (flag.p - before.p) * wide < (flag.name.length + flag.number.length + before.name.length + before.number.length + 2) * letter + edge) flag[row] = 1
  })
  /** An order is a walk from place to place, which turns back where it is wrong, so its flags stay as they are until it is right. */
  const flagLook = (at: number) => {
    if (!placed?.stands.some(stand => stand.at === at)) return undefined
    if (look !== 'again') return look
    return placed.inTurn ? undefined : missed.length && !wrong.includes(at) ? 'picked' : missed.length || typeof said === 'string' ? 'again' : 'picked'
  }
  const turns = placed?.inTurn ? placed.stands.slice(1).map((stand, i) => ({ from: part(placed.stands[i]!.at), to: part(stand.at), wrong: placed.against.includes(i) })) : []
  // A sum starts at zero and its goal stands on a post, so only the other questions have ends to write.
  const ends = hop ?? between
  const places: Place[] = [...marks, ...(ends ? [ends.from, ends.to] : []).filter(at => !marks.some(mark => mark.at === at)).map(at => ({ at, end: true as const }))]

  return (
    <figure className="sx-line" data-testid="number-line" data-look={look} data-still={still || undefined} data-names={!open && (marks.length || ends) ? '' : undefined} data-upright={upright || undefined}>
      <span className="sx-line-words" role="img" aria-label={lineInWords(line)} />
      <span className="sx-line-words" role="status">{look === 'asking' ? '' : landingInWords(line, said)}</span>
      <Ruler low={low} high={high} step={step} places={open ? flags.map(({ at }) => ({ at })) : places} only={numbers} hidden={spot?.shown && look === 'asking' ? spot.at : undefined}>
        {asked ? (
          <div className="sx-line-room">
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
            {now && sum !== undefined ? <div className="sx-line-end" style={where({ '--p': part(sum) })}><b>{sayNumber(sum)}</b></div> :
              now?.look === 'again' && hop && goesPast(now.landed) ? <div className="sx-line-end" style={where({ '--p': part(hop.to) })} /> :
              now && between ? <div className="sx-line-end is-said" data-look={now.look} style={where({ '--p': onLine(part(now.landed)) })}><b>{sayNumber(now.landed)}</b></div> : null}
          </div>
        ) : null}
        {open ? (
          <div className="sx-line-room">
            {turns.length ? (
              <div className="sx-line-turns" key={look} data-look={look}>
                {turns.map(({ from, to, wrong }, i) => <i key={i} data-wrong={wrong || undefined} data-back={to < from || undefined} style={where({ '--p': Math.min(from, to), '--w': Math.abs(to - from), '--turn': i })} />)}
              </div>
            ) : null}
            {flags.map(({ at, name, number, p, row, rowWide }) => (
              <div key={at} className="sx-line-pin is-name" data-look={flagLook(at)} data-side={p < 0.1 ? 'left' : p > 0.9 ? 'right' : undefined} style={where({ '--p': p, '--row': row, '--row-wide': rowWide })}><b>{name} <span>{number}</span></b></div>
            ))}
          </div>
        ) : null}
        {spot && !between ? (
          <div className="sx-line-room">
            {spot.shown ? <div className="sx-line-pin is-asked" style={where({ '--p': part(spot.at) })}><b>?</b></div> : null}
            {drawn ? <div className="sx-line-pin" key={`${drawn.said} ${drawn.look}`} data-look={drawn.look} data-gone={now ? undefined : ''} data-off={offAt(drawn.landed)} style={where({ '--p': onLine(part(drawn.landed)) })}><b>{sayNumber(drawn.landed)}</b></div> : null}
          </div>
        ) : null}
      </Ruler>
    </figure>
  )
}
