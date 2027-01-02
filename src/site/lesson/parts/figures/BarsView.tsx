import type { CSSProperties } from 'react'
import { barOf, claimInWords, claimOf, linksToDraw, reachOf, sayNumber, type BarSide, type Said, type SaidOne } from '@syntax-platform/course'
import { figureInWords, type Figure } from '@syntax-platform/course/parts/core/figure'
import type { AnswerLook } from '../../../course/pageTypes'
import { Peg, usePicking } from '../choose-many/pick'
import './bars.css'

type Bars = Extract<Figure, { type: 'bars' }>

/** What is drawn over one bar: others put on top of it, and how far it is over or under what it is held against. */
interface Over { pile?: BarSide; parts: { from: number; to: number; empty?: true }[] }

/** A bar chart. A checked answer that names a bar colours it, and one that claims something about the bars is drawn into
 *  them. `may` is all that could be answered, so there is room for it from the start. While the learner tries again, the
 *  last wrong answer (`past`) stays as a pale trace. Where the bars are the answers, they are what is pressed. */
export function BarsView({ figure, said = null, look = 'asking', may = [], past = null, missed = [] }: { figure: Bars; said?: Said; look?: AnswerLook; may?: readonly Said[]; past?: Said; missed?: readonly SaidOne[] }) {
  const { bars, title, unit } = figure
  const reach = reachOf(bars, may)
  const asking = look === 'asking'
  const shown = asking ? past : said
  const links = linksToDraw(claimOf(shown, bars) ?? [])
  // Several things said at once are a bar each, and where some are wrong only those are amber.
  const each = (Array.isArray(shown) ? shown as readonly SaidOne[] : [shown as Said]).map(said => ({ at: barOf(said, bars), fine: missed.length > 0 && !missed.includes(said as SaidOne) })).filter(({ at }) => at !== null)
  // A true "is the same as" has no piece to colour, so the bar it speaks of is coloured itself.
  const lit = links.length ? links.flatMap(({ left, op, right, holds }) => (holds && op === '=' ? [left, right] : [])).flatMap(side => (side.bars.length === 1 ? side.bars : [])) : each.map(({ at }) => at)
  const fine = new Set(each.filter(({ fine }) => fine).map(({ at }) => at))

  const picking = usePicking('bars')
  const answers = picking?.placed.answers

  const over = bars.map((): Over => ({ parts: [] }))
  const levels = links.map(({ left, right }) => {
    for (const side of [left, right]) if (side.bars.length > 1) over[side.bars[0]!]!.pile = side
    const [low, high] = left.value <= right.value ? [left, right] : [right, left]
    const at = high.bars[0] ?? low.bars[0]!
    if (low.value !== high.value) over[at]!.parts.push({ from: low.value, to: high.value, ...(high.bars.length ? {} : { empty: true }) })
    const free = [left, right].find(side => !side.bars.length)
    const ends = free ? null : [low.bars[0]!, high.bars[0]!].sort((one, two) => one - two)
    return { at: free?.value ?? low.value, from: ends ? (ends[0]! + 0.5) / bars.length : 0, to: ends ? (ends[1]! + 0.5) / bars.length : 1 }
  })
  const box = (from: number, to: number) => ({ '--from': from / reach, '--part': (to - from) / reach }) as CSSProperties

  return (
    <figure className="sx-figure sx-figure-bars" data-picture data-testid="bars" data-look={asking && past !== null ? 'past' : look} data-pick={answers ? '' : undefined}>
      <span className="sx-sr" role="img" aria-label={figureInWords(figure)} />
      <span className="sx-sr" role="status">{asking || shown === null ? '' : claimInWords(shown, bars)}</span>
      <div className="sx-figure-plot" aria-hidden={answers ? undefined : true}>
        {levels.map((level, i) => <span key={`${shown} ${i}`} className="sx-figure-level" style={{ '--from': level.at / reach, left: `${level.from * 100}%`, right: `${(1 - level.to) * 100}%` } as CSSProperties} />)}
        {bars.map((bar, i) => {
          const { pile, parts } = over[i]!
          let top = bar.value
          const answer = answers?.[i]
          const is = answer === undefined ? undefined : picking!.look(answer)
          return (
            <div className="sx-figure-col" key={i} data-lit={!answers && lit.includes(i) ? (fine.has(i) ? 'fine' : '') : undefined} data-is={is}>
              <span className="sx-figure-value" aria-hidden="true">{sayNumber(pile?.value ?? bar.value)}</span>
              {pile ? <span className="sx-figure-room" style={box(bar.value, pile.value)} /> : null}
              <span className="sx-figure-bar" style={box(0, bar.value)}>{pile ? bar.value : answer !== undefined ? <Peg on={is !== undefined && is !== 'quiet' && is !== 'tried'} cross={is === 'again'} /> : null}</span>
              {pile?.bars.slice(1).map((other, n) => {
                const from = top
                top += bars[other]!.value
                return <span key={`${shown} ${n}`} className="sx-figure-piece" style={{ ...box(from, top), '--turn': n } as CSSProperties}>{bars[other]!.value}</span>
              })}
              {parts.map((part, n) => <span key={`${shown} ${n}`} className="sx-figure-part" data-empty={part.empty} style={box(part.from, part.to)} />)}
              {answer !== undefined ? <button type="button" {...picking!.part(answer, `${bar.label}, ${sayNumber(bar.value)}`)} style={box(0, bar.value)} /> : null}
            </div>
          )
        })}
      </div>
      <div className="sx-figure-names" aria-hidden="true" style={{ '--bars': bars.length, '--longest': Math.max(...bars.flatMap(({ label }) => label.split(/\s+/)).map(word => word.length)) } as CSSProperties}>
        {bars.map((bar, i) => <span className="sx-figure-label" key={i}>{bar.label}</span>)}
      </div>
      <figcaption aria-hidden="true">{title}{unit && !title.toLowerCase().includes(unit.toLowerCase()) ? ` (${unit})` : ''}</figcaption>
    </figure>
  )
}
