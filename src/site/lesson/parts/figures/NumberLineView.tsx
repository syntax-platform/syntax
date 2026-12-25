import { useState } from 'react'
import { landingInWords, lands, lineInWords, sayNumber, walkOn, type NumberLine, type Said, type Walk } from '@syntax-platform/course'
import type { AnswerLook } from '../../../course/pageTypes'
import { DESK, PHONE, Ruler, where } from './Ruler'
import './number-line.css'

/** A number line. A length that is asked for is a gap over it, and a checked answer is laid into the gap, step by step, as a
    piece of its own length. A sum is a piece for each number, end to end. A place that is asked for is a pin, and a checked answer is a pin of its own where it truly stands. */
export function NumberLineView({ line, said, look }: { line: NumberLine; said: Said; look: AnswerLook }) {
  const { low, high, step, marks, hop, spot, sum, numbers } = line
  const part = (value: number) => (value - low) / (high - low)
  const landed = look === 'asking' ? null : lands(line, said)
  const now = landed === null ? null : { said, landed, look, pieces: (walkOn(line, said)?.pieces ?? []).filter(piece => piece.from !== piece.to || said === 0) }
  // The last piece stays until it has faded, and a page that is opened again already answered holds still.
  const [last, setLast] = useState(now)
  const [still] = useState(look !== 'asking')
  if (now && (now.said !== last?.said || now.look !== last.look)) setLast(now)
  const drawn = now ?? last

  const span = (from: number, to: number) => {
    const [a, b] = [part(from), part(to)].sort((one, two) => one - two) as [number, number]
    return where({ '--p': Math.max(-0.02, a), '--w': Math.min(1.02, b) - Math.max(-0.02, a) })
  }
  const asked = hop ?? (sum === undefined ? null : { from: 0, to: sum })
  const sizeOf = ({ from, to }: Walk['pieces'][number]) => Math.abs(Number((to - from).toPrecision(12)))
  /** Whether a number is wider than its piece: on every screen, or only on a phone. One that is partly taken back has no middle to write in. */
  const over = (piece: Walk['pieces'][number]) => {
    const middle = (piece.from + piece.to) / 2
    if (drawn!.pieces.some(one => sum !== undefined && one.to < one.from && one !== piece && one.to <= middle + step && one.from >= middle)) return 'back'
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
  // With nothing asked on the line, its names are the picture. They stand over it on flags, and an answer fills in the one it says.
  const named = !asked && !spot && marks.length > 0
  const flags = [...marks].sort((a, b) => a.at - b.at).map(({ at, name }) => ({ name, p: part(at), row: 0 }))
  flags.forEach((flag, i) => {
    const before = flags[i - 1]
    if (before && before.row === 0 && (flag.p - before.p) * PHONE < (flag.name.length + before.name.length) * 5 + 30) flag.row = 1
  })
  const places = [...marks, ...(asked ? [asked.from, asked.to] : []).filter(at => !marks.some(mark => mark.at === at)).map(at => ({ at }))]

  return (
    <figure className="sx-line" data-testid="number-line" data-look={look} data-still={still || undefined}>
      <span className="sx-line-words" role="img" aria-label={lineInWords(line)} />
      <span className="sx-line-words" role="status">{now ? landingInWords(line, said) : ''}</span>
      <Ruler low={low} high={high} step={step} places={named ? marks.map(({ at }) => ({ at })) : places} only={numbers} hidden={spot?.shown && look === 'asking' ? spot.at : undefined}>
        {asked ? (
          <div className="sx-line-room">
            <div className="sx-line-gap" style={span(asked.from, asked.to)}><b>{sum === undefined ? '?' : sayNumber(sum)}</b></div>
            {drawn ? (
              <div className="sx-line-laid" key={`${drawn.said} ${drawn.look}`} data-look={drawn.look} data-gone={now ? undefined : ''}>
                {drawn.pieces.map((piece, n) => {
                  const size = sizeOf(piece)
                  const before = drawn.pieces.slice(0, n).reduce((all, one) => all + sizeOf(one), 0) / long
                  const away = sum !== undefined && piece.to < piece.from
                  return (
                    <div key={n} className="sx-line-piece" data-none={size === 0 || undefined} data-away={away || undefined} data-over={over(piece)} style={{ ...span(piece.from, piece.to), ...where({ '--ends': before + size / long }) }}>
                      <span className="sx-line-steps" data-back={piece.to < piece.from || undefined}>
                        {stepsOf(size).map(({ at, wide, few }, i, all) => <i key={i} data-first={i === 0 || !few || undefined} style={where({ '--at': at, '--wide': wide, '--late': before + i / all.length * size / long })} />)}
                      </span>
                      <b>{away ? '−' : ''}{hop ? sayNumber(drawn.said as number) : sayNumber(size)}</b>
                    </div>
                  )
                })}
              </div>
            ) : null}
            {now?.look === 'again' && now.pieces.some(piece => (piece.to - asked.to) * Math.sign(asked.to - asked.from) > 0) ? <div className="sx-line-end" style={where({ '--p': part(asked.to) })} /> : null}
          </div>
        ) : null}
        {named ? (
          <div className="sx-line-room">
            {flags.map(({ name, p, row }) => (
              <div key={name} className="sx-line-pin is-name" data-look={look !== 'asking' && name === said ? look : undefined} data-side={p < 0.1 ? 'left' : p > 0.9 ? 'right' : undefined} style={where({ '--p': p, '--row': row })}><b>{name}</b></div>
            ))}
          </div>
        ) : null}
        {spot ? (
          <div className="sx-line-room">
            {spot.shown ? <div className="sx-line-pin is-asked" style={where({ '--p': part(spot.at) })}><b>?</b></div> : null}
            {drawn ? <div className="sx-line-pin" key={`${drawn.said} ${drawn.look}`} data-look={drawn.look} data-gone={now ? undefined : ''} style={where({ '--p': Math.max(-0.02, Math.min(1.02, part(drawn.landed))) })}><b>{sayNumber(drawn.landed)}</b></div> : null}
          </div>
        ) : null}
      </Ruler>
    </figure>
  )
}
