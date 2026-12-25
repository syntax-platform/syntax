import { useState } from 'react'
import { landingInWords, lands, lineInWords, sayNumber, type NumberLine, type Said } from '@syntax-platform/course'
import type { AnswerLook } from '../../../course/pageTypes'
import { DESK, PHONE, Ruler, where } from './Ruler'
import './number-line.css'

/** A number line. A length that is asked for is a gap over it, and a checked answer is laid into the gap, step by step, as a
    piece of its own length. A place that is asked for is a pin, and a checked answer is a pin of its own where it truly stands. */
export function NumberLineView({ line, said, look }: { line: NumberLine; said: Said; look: AnswerLook }) {
  const { low, high, step, marks, hop, spot, numbers } = line
  const part = (value: number) => (value - low) / (high - low)
  const landed = look === 'asking' ? null : lands(line, said)
  const now = landed === null ? null : { said: said as number, landed, look }
  // The last piece stays until it has faded, and a page that is opened again already answered holds still.
  const [last, setLast] = useState(now)
  const [still] = useState(look !== 'asking')
  if (now && (now.said !== last?.said || now.look !== last.look)) setLast(now)
  const drawn = now ?? last

  const span = (from: number, to: number) => {
    const [a, b] = [part(from), part(to)].sort((one, two) => one - two) as [number, number]
    return where({ '--p': Math.max(-0.02, a), '--w': Math.min(1.02, b) - Math.max(-0.02, a) })
  }
  /** Whether a number is wider than its piece: on every screen, or only on a phone. */
  const over = ({ said, landed }: NonNullable<typeof now>) => {
    const wide = Math.abs(part(landed) - part(hop!.from)), letters = sayNumber(said).length
    return wide * DESK < letters * 38 + 18 ? 'all' : wide * PHONE < letters * 24 + 14 ? 'phone' : undefined
  }
  /** A piece is laid step by step from where it starts. More steps than can be followed are laid as ten. */
  const steps = ({ said }: NonNullable<typeof now>) => {
    const whole = Math.abs(said) / step, few = whole <= 20
    const count = few ? Math.ceil(whole - 1e-9) : 10
    return Array.from({ length: count }, (_, i) => ({ at: i / (few ? whole : 10), wide: Math.min(1, few ? whole - i : 1) / (few ? whole : 10), few }))
  }
  const places = [...marks, ...(hop ? [hop.from, hop.to] : []).filter(at => !marks.some(mark => mark.at === at)).map(at => ({ at }))]

  return (
    <figure className="sx-line" data-testid="number-line" data-look={look} data-still={still || undefined}>
      <span className="sx-line-words" role="img" aria-label={lineInWords(line)} />
      <span className="sx-line-words" role="status">{now ? landingInWords(line, said) : ''}</span>
      <Ruler low={low} high={high} step={step} places={places} only={numbers} hidden={spot?.shown && look === 'asking' ? spot.at : undefined}>
        {hop ? (
          <div className="sx-line-room">
            <div className="sx-line-gap" style={span(hop.from, hop.to)}><b>?</b></div>
            {drawn ? (
              <div className="sx-line-piece" key={`${drawn.said} ${drawn.look}`} data-look={drawn.look} data-gone={now ? undefined : ''} data-none={drawn.said === 0 || undefined} data-over={over(drawn)} style={span(hop.from, drawn.landed)}>
                <span className="sx-line-steps" data-back={drawn.said * (hop.to - hop.from) < 0 || undefined}>
                  {steps(drawn).map(({ at, wide, few }, i, all) => <i key={i} data-first={i === 0 || !few || undefined} style={where({ '--at': at, '--wide': wide, '--late': i / all.length })} />)}
                </span>
                <b>{sayNumber(drawn.said)}</b>
              </div>
            ) : null}
          </div>
        ) : null}
        {spot ? (
          <div className="sx-line-room">
            {spot.shown ? <div className="sx-line-pin is-asked" style={where({ '--p': part(spot.at) })}><b>?</b></div> : null}
            {drawn ? <div className="sx-line-pin" key={`${drawn.said} ${drawn.look}`} data-look={drawn.look} data-gone={now ? undefined : ''} style={where({ '--p': Math.max(-0.02, Math.min(1.02, part(drawn.landed))) })}><b>{sayNumber(drawn.said)}</b></div> : null}
          </div>
        ) : null}
      </Ruler>
    </figure>
  )
}
