import { Fragment } from 'react'
import { sayNumber } from '@syntax-platform/course'
import { PieceSign, type Picking } from '../../choose-many/pick'
import type { InPicture } from '../../choose-many/inPicture'
import { where } from './Line'
import { wideOf } from './stand'
import './strip.css'

type OnLine = Extract<InPicture, { of: 'line' }>

/** Whole numbers whose answers are pressed where they stand: one solid strip with a cell of one size to each number. The ones
 *  to press are keys that fill their cell, and the value they are compared with (`against`) is a dark cell. When it is over
 *  the stretch that is right (`part`) floods from there to its end. */
export function Strip({ on, against, part, picking, still }: { on: OnLine['on']; against: readonly number[]; part: OnLine['part']; picking: Picking; still: boolean }) {
  const { low, high, step, places } = on
  const count = (high - low) / step + 1
  const all = Array.from({ length: count }, (_, i) => low + i * step)
  const looks = places.map((_, i) => picking.look(i))
  const over = looks.includes('right') ? 'right' : looks.includes('shown') ? 'shown' : undefined
  const [from, to] = part ? [part.from ?? low - step, part.to ?? high + step] : [high, low]
  const floods = (at: number) => !!part && at >= from && at <= to && !(against.includes(at) && !places.includes(at))
  /** How far the flood has come when it reaches a number, 0 to 1. It runs from the value compared with. */
  const reached = (at: number) => (part ? (part.from === null ? part.to! - at : at - part.from) / (count * step) : 0)
  return (
    <div className="sx-strip" data-over={over} data-parted={part ? '' : undefined} data-way={part?.from === null ? 'down' : undefined} data-still={still || undefined} style={where({ '--count': count, '--widest': Math.max(wideOf(sayNumber(low)), wideOf(sayNumber(high))) })}>
      <div className="sx-strip-ground" aria-hidden="true">
        {over ? all.map((at, i) => (floods(at) ? <i key={at} data-end={i === 0 ? 'low' : i === count - 1 ? 'high' : undefined} style={{ ...where({ '--run': reached(at) }), gridColumn: i + 1 }} /> : null)) : null}
      </div>
      {all.map(at => {
        const answer = places.indexOf(at)
        const says = sayNumber(at)
        return (
          <Fragment key={at}>
            {answer < 0
              ? <span className="sx-strip-cell" data-against={against.includes(at) || undefined} data-in={over && floods(at) ? '' : undefined} aria-hidden="true" style={where({ '--run': reached(at) })}><b>{says}</b></span>
              : <button type="button" {...picking.part(answer)} className="sx-page-choice sx-solid sx-strip-key" style={where({ '--run': reached(at) })}><i className="sx-strip-reach" /><b>{says}</b><PieceSign look={looks[answer]} /></button>}
          </Fragment>
        )
      })}
    </div>
  )
}
