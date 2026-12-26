// Build an answer from tiles: how it is drawn. The rules are in declaration.ts, and how a tile is picked up and
// put down is core/useTiles; nothing here decides anything.
import { memo, useMemo, useRef } from 'react'
import { isSettled } from '@syntax-platform/course/parts/core/contract'
import { isTall, LANDS, Piece, Sign, type PieceLook } from '../core/Piece'
import { Tex } from '../core/Rich'
import { mathsInWords } from '@syntax-platform/course/parts/core/say-maths'
import { useTiles } from '../core/useTiles'
import type { ViewProps } from '../core/view'
import { canComeTo, comesTo, entryOf, says, shapeOf, tileId } from '@syntax-platform/course/parts/build-from-tiles/declaration'
import type { BuildFromTilesInput, TilesState } from '@syntax-platform/course/parts/build-from-tiles/declaration'
import { bare, isOver, wrapGroups } from './line-breaks'
import { ABOUT, sidesOf } from './placed'
import { useOneLine } from './oneLine'

type Q = BuildFromTilesInput

/** Setting maths is slow, so a face is only set again when it says something else. */
const Fixed = memo(function Fixed({ latex }: { latex: string }) {
  return <span className="sx-tiles-fixed"><Tex latex={latex} /></span>
})
const Face = memo(function Face({ latex, live, look }: { latex: string; live?: boolean; look?: PieceLook }) {
  return <Piece live={live} look={look}><Tex latex={latex} /></Piece>
})
/** The whole line is right or not, so the board has the sign and no piece is called wrong: which one to change is the
 *  learner's to work out. */
const SIGNS: Record<string, PieceLook> = { wrong: 'again', right: 'right', answer: 'shown' }

const MARK_WORDS: Record<string, string> = { none: '', tried: ', already checked and not right', wrong: ', not right', right: ', right', answer: ', the answer' }

export function TilesView({ input: q, before, state, standing, act }: ViewProps<Q, TilesState>) {
  const shape = useMemo(() => shapeOf(q.line, q.equalTo ?? null), [q.line, q.equalTo])
  const groups = useMemo(() => wrapGroups(shape.fixed), [shape])
  const sideOf = useMemo(() => sidesOf(q, before), [q, before])
  const line = useRef<HTMLDivElement>(null)
  useOneLine(line, groups)
  const n = shape.spaces
  const locked = isSettled(standing) || standing === 'checking'
  const mark = standing === 'right' ? 'right' : standing === 'wrong-retry' || standing === 'wrong-final' ? 'wrong' : standing === 'shown' ? 'answer' : entryOf(q, state).at === 'tried' ? 'tried' : 'none'
  const sum = mark === 'wrong' ? comesTo(q, state) : null
  const word = (id: string | null) => mathsInWords(says(q, id) ?? '')
  const { root, space, tray, carrying } = useTiles({
    spaces: state.spaces, tiles: q.tiles.map((_, i) => tileId(i)), once: q.copies === 'one', locked, judged: standing !== 'working',
    word, face: (id, at) => <Face latex={says(q, id) ?? ''} live look={at === undefined ? undefined : mark === 'right' ? 'right' : mark === 'answer' ? 'shown' : 'picked'} />, act, lands: LANDS,
  })

  const [finds, about] = [q.finds?.replace(ABOUT, ''), !!q.finds && ABOUT.test(q.finds)]
  /** Only a line with an equals sign of its own is worked out in rows. Any other stands behind what it finds. */
  const under = groups.length > 1 && q.line.includes('=')
  const lineInWords = (finds ? `${mathsInWords(finds)} ${about ? 'is about' : 'equals'} ` : '') + shape.fixed
    .map((_, i) => {
      const id = state.spaces[i] ?? null
      const space = i < n ? ` space ${i + 1}${id ? `, ${word(id)},` : ', empty,'} ` : ''
      return `${mathsInWords(bare(shape.fixed, i))}${isOver(shape.fixed, i - 1) ? ' over' : ''}${space}`
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/,$/, '')

  const gap = (at: number) => { const { button, inside } = space(at); return <button key={`space-${at}`} {...button} data-side={sideOf(at, says(q, state.spaces[at] ?? null) ?? '')}>{inside}</button> }

  return (
    <div ref={root} className="sx-tiles sx-tiles-solid sx-tiles-equation" role="group" aria-label="Build the line from the tiles" data-mark={mark} data-tall={q.tiles.some(isTall) ? '' : undefined} data-carrying={carrying}>
      <p className="sx-sr">
        The line{MARK_WORDS[mark]}: {lineInWords}. {locked ? '' : 'Press a tile to put it in the next empty space. Press a space to choose it, or to take its tile out. On a tile in the line, the arrow keys move it.'}
      </p>

      <div className="sx-tiles-board">
        <Sign look={SIGNS[mark]} />
      <div ref={line} className="sx-tiles-line" data-finds={finds && under ? '' : undefined} role="group" aria-label="The line">
        {/* Each group stays together when the line wraps: the line breaks before a sign, never between a space and what it multiplies. */}
        {finds ? <span className="sx-tiles-finds" data-side={sideOf(-1, finds)}><Fixed latex={finds} /></span> : null}
        {groups.map((group, g) => (
          <span className="sx-tiles-step" key={g}>
            {finds && !g ? <Fixed latex={about ? '{}\\approx{}' : '{}={}'} /> : null}
            {group.map((item, k) => {
              if (item.kind === 'maths') return <Fixed key={k} latex={item.latex} />
              if (item.kind === 'fraction') return <span key={k} className="sx-tiles-fraction">{gap(item.over)}<span className="sx-tiles-bar" aria-hidden="true" />{gap(item.under)}</span>
              return gap(item.index)
            })}
          </span>
        ))}
      </div>
        {/* What the learner's own numbers come to. The reply says it in words. */}
        {canComeTo(q) ? <span className="sx-tiles-sum" aria-hidden="true">{sum ? <Tex latex={sum} /> : null}</span> : null}
      </div>

      {tray}
    </div>
  )
}
