// Build an answer from tiles: how it is drawn. The rules are in declaration.ts, and how a tile is picked up and
// put down is core/useTiles; nothing here decides anything.
import { memo, useMemo, useRef } from 'react'
import { isSettled } from '@syntax-platform/course/parts/core/contract'
import { Cross, Tick } from '../core/Marks'
import { Tex } from '../core/Rich'
import { mathsInWords } from '@syntax-platform/course/parts/core/say-maths'
import { useTiles } from '../core/useTiles'
import type { ViewProps } from '../core/view'
import { canComeTo, comesTo, entryOf, says, shapeOf, tileId } from '@syntax-platform/course/parts/build-from-tiles/declaration'
import type { BuildFromTilesInput, TilesState } from '@syntax-platform/course/parts/build-from-tiles/declaration'
import { wrapGroups } from './line-breaks'
import { useOneLine } from './oneLine'

type Q = BuildFromTilesInput

/** Setting maths is slow, so a face is only set again when it says something else. */
const Fixed = memo(function Fixed({ latex }: { latex: string }) {
  return <span className="sx-tiles-fixed"><Tex latex={latex} /></span>
})
const Face = memo(function Face({ latex, live }: { latex: string; live?: boolean }) {
  return <span className="sx-tile-face" data-live={live ? '' : undefined}><Tex latex={latex} /></span>
})

const MARK_WORDS: Record<string, string> = { none: '', tried: ', already checked and not right', wrong: ', not right', right: ', right', answer: ', the answer' }

export function TilesView({ input: q, state, standing, act }: ViewProps<Q, TilesState>) {
  const shape = useMemo(() => shapeOf(q.line, q.equalTo ?? null), [q.line, q.equalTo])
  const sorts = useMemo(() => [...new Set(q.tiles)], [q.tiles])
  const groups = useMemo(() => wrapGroups(shape.fixed), [shape])
  const line = useRef<HTMLDivElement>(null)
  useOneLine(line, groups)
  const n = shape.spaces
  const locked = isSettled(standing) || standing === 'checking'
  const mark = standing === 'right' ? 'right' : standing === 'wrong-retry' || standing === 'wrong-final' ? 'wrong' : standing === 'shown' ? 'answer' : entryOf(q, state).at === 'tried' ? 'tried' : 'none'
  const sum = mark === 'wrong' ? comesTo(q, state) : null
  const word = (id: string | null) => mathsInWords(says(q, id) ?? '')
  const { root, space, tray, carrying } = useTiles({
    spaces: state.spaces, tiles: q.tiles.map((_, i) => tileId(i)), once: q.copies === 'one', locked, judged: standing !== 'working',
    word, face: id => <Face latex={says(q, id) ?? ''} live />, act,
  })

  const lineInWords = shape.fixed
    .map((piece, i) => {
      const id = state.spaces[i] ?? null
      const space = i < n ? ` space ${i + 1}${id ? `, ${word(id)},` : ', empty,'} ` : ''
      return `${mathsInWords(piece)}${space}`
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/,$/, '')

  return (
    <div ref={root} className="sx-tiles sx-tiles-maths" role="group" aria-label="Build the line from the tiles" data-mark={mark} data-carrying={carrying}>
      <p className="sx-sr">
        The line{MARK_WORDS[mark]}: {lineInWords}. {locked ? '' : 'Press a tile to put it in the next empty space. Press a space to choose it, or to take its tile out. On a tile in the line, the arrow keys move it.'}
      </p>

      <div ref={line} className="sx-tiles-line" role="group" aria-label="The line">
        {/* Right and wrong are never told by colour alone: the line carries a tick or a cross as well. */}
        {(mark === 'right' || mark === 'answer' || mark === 'wrong') && <span className="sx-tiles-mark" aria-hidden="true">{mark === 'wrong' ? <Cross /> : <Tick />}</span>}
        {/* Each group stays together when the line wraps: the line breaks before a sign, never between a space and what it multiplies. */}
        {groups.map((group, g) => (
          <span className="sx-tiles-step" key={g}>
            {group.map((item, k) => {
              if (item.kind === 'maths') return <Fixed key={k} latex={item.latex} />
              const { button, live } = space(item.index)
              return (
                <button key={k} {...button}>
                  {/* Every tile, unseen, in the same cell: a space is as wide as the widest tile, so the line never shifts. */}
                  <span className="sx-space-room" aria-hidden="true">
                    {sorts.map(text => <Face key={text} latex={text} />)}
                  </span>
                  {live}
                </button>
              )
            })}
          </span>
        ))}
        {/* What the learner's own numbers come to. The reply says it in words. */}
        {canComeTo(q) ? <span className="sx-tiles-sum" aria-hidden="true">{sum ? <Tex latex={sum} /> : null}</span> : null}
      </div>

      {tray}
    </div>
  )
}
