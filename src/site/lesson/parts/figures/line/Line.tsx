import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { sayNumber } from '@syntax-platform/course'
import type { TileLook } from '../../core/AnswerTile'
import { PieceSign, type Picking } from '../../choose-many/pick'
import { AIR as ASIDE, APART, BAR, blockOf, edgeOf, LEAST, wideOf } from './stand'
import '../../choose-many/pieces.css'
import './line.css'

export const where = (style: Record<`--${string}`, number>) => style as CSSProperties

/** A place that is marked: a bead on the line, its number bold under it and its name under that. The value a question
 *  compares with is a bar across the line. */
export interface Marked { at: number; name?: string; bar?: true; look?: TileLook | 'asked'; /** Only its number, where something else shows the place. */ bare?: true }
/** A solid piece on the line, which says a number itself. */
export interface Block { at: number; says: string; look?: TileLook | 'asked'; answer?: ReturnType<Picking['part']> }

const NUMBER = 18, BOLD = 23, NAME = 17, AIR = 8, ROOM_UP = 30, STANDS = 250

function useSize() {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ wide: LEAST, tall: 0 })
  useLayoutEffect(() => {
    const box = ref.current
    if (!box || typeof ResizeObserver === 'undefined') return
    const read = () => {
      const [wide, tall] = [box.clientWidth, box.parentElement!.clientHeight]
      if (wide) setSize(old => (old.wide === wide && old.tall === tall ? old : { wide, tall }))
    }
    read()
    const watch = new ResizeObserver(read)
    watch.observe(box)
    return () => watch.disconnect()
  }, [])
  return [ref, size] as const
}

/** The line with numbers. Each number is on it once: in its block, bold under its mark, or quiet under its dot where it has
 *  room. `part` is the stretch that is right, and an open end of it runs to the arrow. `children` stand on the line, and
 *  `--p` (0 to 1) says how far along it they are; `above` is drawn over it and takes no room, and `under` hangs below its numbers. `up` stands it on its end where it has the
 *  height. */
export function Line({ low, high, step, marks = [], blocks = [], part, only, hidden, up: upright, end, children, above, under }: {
  low: number; high: number; step: number; marks?: readonly Marked[]; blocks?: readonly Block[]; part?: { from: number | null; to: number | null } | null; only?: readonly number[]; hidden?: number; up?: boolean; end?: 'low' | 'high'; children?: ReactNode; above?: ReactNode; under?: ReactNode
}) {
  const [ref, { wide, tall }] = useSize()
  const up = !!upright && tall >= STANDS
  const share = (at: number) => (at - low) / (high - low)
  const edge = up ? 26 : edgeOf(wide)
  const long = (up ? tall : wide) - 2 * edge
  const count = Math.round((high - low) / step)
  const all = Array.from({ length: count + 1 }, (_, i) => Number((low + i * step).toPrecision(12)))
  const held = new Set([...blocks, ...marks].map(({ at }) => at))
  const bold = marks.filter(({ at }) => !blocks.some(block => block.at === at))
  const size = (at: number, letter: number) => (up ? ROOM_UP : wideOf(sayNumber(at)) * letter + AIR)
  const widest = Math.max(...all.map(at => size(at, NUMBER)))
  const zero = Math.max(0, all.indexOf(0))
  const every = [1, 2, 5, 10, 20].find(one => one / count * long >= widest) ?? count + 1
  const quiet = all.filter((at, i) => !held.has(at) && at !== hidden && (only ? only.includes(at) : (i - zero) % every === 0)
    && bold.every(one => Math.abs(share(one.at) - share(at)) * long >= (size(one.at, BOLD) + size(at, NUMBER)) / 2 + 5))

  /** Under a piece that says a name, so that its number is there too. */
  const named = blocks.filter(({ at, says, look }) => look !== 'asked' && says !== sayNumber(at)).map(({ at }) => at)

  const rank = (mark: Marked) => (mark.look ? 1 : 0)
  /** Where two bold numbers would touch, the answer's is there. */
  const crowded = (mark: Marked) => !up && bold.some(one => rank(one) > rank(mark) && Math.abs(share(one.at) - share(mark.at)) * long < (size(one.at, BOLD) + size(mark.at, BOLD)) / 2 - 2)

  // Two names that would touch stand one under the other.
  const names = bold.filter(({ name }) => name).sort((a, b) => a.at - b.at)
  const rows: number[] = []
  names.forEach(({ at, name }, i) => {
    const before = names[i - 1]
    rows.push(!up && before && !rows[i - 1] && share(at) * long - share(before.at) * long < (wideOf(before.name! + name!) * NAME) / 2 + AIR ? 1 : 0)
  })
  const rowOf = (mark: Marked) => rows[names.indexOf(mark)]

  const pressed = blocks.filter(({ answer }) => answer).sort((a, b) => a.at - b.at)
  const stood = [...blocks].sort((a, b) => a.at - b.at)
  const near = Math.min(1, ...stood.slice(1).map(({ at }, i) => share(at) - share(stood[i]!.at)))
  /** As wide as it can be with the same on the other side of it, and no wider than looks right. */
  const large = wide >= 600
  const roomOf = ({ at, says }: Block) => {
    const least = blockOf(says)
    if (up) return Math.max(64, least)
    const beside = stood.filter(one => one.at !== at).map(one => Math.abs(share(one.at) - share(at)) * long - APART)
    const bars = bold.filter(({ bar }) => bar).map(one => 2 * (Math.abs(share(one.at) - share(at)) * long - BAR))
    const free = Math.min(...beside, ...bars, 2 * (Math.min(share(at), 1 - share(at)) * long + edge - ASIDE))
    return Math.max(least, Math.min(free, Math.max(large ? 72 : 52, blockOf(says, large ? 26 : 21) + 6)))
  }
  /** Every piece on it is written in one size. */
  const letter = Math.min(large ? 28 : 23, ...stood.map(one => (roomOf(one) - 6) / wideOf(one.says)))
  /** The space that picks a block goes half way to the one beside it. */
  const half = (one: Block, by: 1 | -1) => {
    const beside = pressed[pressed.indexOf(one) + by]
    return beside ? Math.abs(share(beside.at) - share(one.at)) / 2 : near / 2
  }

  const over = children ? <div className="sx-rail-over" aria-hidden="true">{children}</div> : null
  return (
    <div ref={ref} className="sx-rail" data-up={up || undefined} data-end={end} style={{ '--edge': `${edge}px` } as CSSProperties}>
      {over}
      {above ? <div className="sx-rail-above" aria-hidden="true">{above}</div> : null}
      <div className="sx-rail-line" data-on={blocks.length ? 'blocks' : children ? 'over' : undefined} data-names={names.length ? (rows.includes(1) ? 2 : 1) : undefined}>
        <i className="sx-rail-bar" />
        {part ? <i className="sx-rail-part" data-open={part.from === null ? 'low' : part.to === null ? 'high' : undefined} style={where({ '--p': share(part.from ?? low), '--w': share(part.to ?? high) - share(part.from ?? low) })} /> : null}
        {all.map(at => (held.has(at) ? null : <i key={at} className="sx-rail-dot" style={where({ '--p': share(at) })} />))}
        {[...quiet, ...named].map(at => <span key={at} className="sx-rail-number" aria-hidden="true" style={where({ '--p': share(at) })}>{sayNumber(at)}</span>)}
        {bold.map(mark => (
          <span key={mark.at} className="sx-rail-mark" aria-hidden="true" data-bar={mark.bar} data-look={mark.look} data-side={!up && mark.name ? share(mark.at) < 0.1 ? 'low' : share(mark.at) > 0.9 ? 'high' : undefined : undefined} style={where({ '--p': share(mark.at), '--row-of': rowOf(mark) ?? 0 })}>
            {mark.bare ? null : <i />}{crowded(mark) ? null : <b>{sayNumber(mark.at)}</b>}{mark.name ? <em>{mark.name}</em> : null}
          </span>
        ))}
        {stood.map(block => {
          const { at, says, look, answer } = block
          const style = where({ '--p': share(at), '--wide': roomOf(block), '--letter': letter, '--before': half(block, -1), '--after': half(block, 1), '--run': part ? Math.abs(share(at) - share(part.from ?? part.to ?? low)) : 0 })
          const inside = <>{answer ? <i className="sx-rail-reach" /> : null}<b>{says}</b>{look === 'asked' ? null : <PieceSign look={look} />}</>
          return answer
            ? <button key={at} type="button" {...answer} className={`${answer.className} sx-solid sx-rail-block`} style={style}>{inside}</button>
            : <span key={`${at} ${says} ${look}`} className="sx-solid sx-rail-block" data-look={look} aria-hidden="true" style={style}>{inside}</span>
        })}
      </div>
      {under ? <div className="sx-rail-under">{under}</div> : null}
    </div>
  )
}
