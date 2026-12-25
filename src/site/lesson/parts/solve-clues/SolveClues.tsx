// Work out from clues where each thing goes: how it is drawn. The clues are read and solved in the course package
// (kinds/solve-clues), and how a tile is picked up and put down is core/useTiles.
import { useId, useMemo, type CSSProperties } from 'react'
import { brokenClues, thingTiles, type PageDoc, type SolveCluesAnswer, type SolveCluesInput } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { Cross } from '../core/Marks'
import { Rich } from '../core/Rich'
import { useTiles } from '../core/useTiles'
import './solve-clues.css'

const Face = ({ says, live }: { says: string; live?: boolean }) => <span className="sx-tile-face" data-live={live ? '' : undefined}>{says}</span>

export function SolveCluesPage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as SolveCluesInput
  const { evaluation, value } = context.answer
  const board = (value as SolveCluesAnswer | undefined) ?? input.places.map(() => null)
  const id = useId()
  const tiles = useMemo(() => thingTiles(input), [input])
  // After a miss the board stays as it is and can be changed at once: the next move is the next try.
  const locked = evaluation === 'correct' || evaluation === 'revealed'
  const mark = evaluation === 'correct' ? 'right' : evaluation === 'revealed' ? 'answer' : evaluation === 'incorrect-retry' ? 'wrong' : 'none'
  const broken = mark === 'wrong' ? brokenClues(input, board) : []

  const { root, space, tray, carrying } = useTiles({
    spaces: board, tiles: tiles.map(tile => tile.id), once: true, locked, judged: evaluation !== 'unsubmitted',
    word: tile => tile ?? '', face: tile => <Face says={tile} live />,
    act: call => { context.act?.(call); context.cue?.('select') },
  })

  return (
    <div className="sx-clues" data-long={input.things.some(thing => thing.length > 18) ? '' : undefined} data-testid="page-solve-clues">
      <p className="sx-page-prompt" id={id}><Rich text={input.prompt} /></p>
      <ul className="sx-clues-list" aria-label="Clues">
        {input.clues.map((clue, i) => (
          <li key={i} data-broken={broken.includes(i) ? '' : undefined}>
            <i aria-hidden="true">{broken.includes(i) ? <Cross /> : null}</i>
            <span>{clue}{broken.includes(i) ? <span className="sx-page-said">, not true yet</span> : null}</span>
          </li>
        ))}
      </ul>
      <div ref={root} className="sx-tiles sx-part" data-mark={mark} data-carrying={carrying} role="group" aria-labelledby={id}>
        <p className="sx-page-said">Press a tile to put it in the next open place. Press a place to choose it, or to take its tile out.</p>
        <ol className="sx-clues-board" style={{ '--place': `${Math.max(3, ...input.places.map(place => place.length))}ch` } as CSSProperties}>
          {input.places.map((place, i) => {
            const { button, live } = space(i)
            return (
              <li key={place}>
                <span className="sx-clues-place" aria-hidden="true">{place}</span>
                <button {...button} aria-label={button['aria-label'].replace(/^Space \d+ of \d+/, place)}>
                  <span className="sx-space-room" aria-hidden="true">{tiles.map(tile => <Face key={tile.id} says={tile.says} />)}</span>
                  {live}
                </button>
              </li>
            )
          })}
        </ol>
        {tray}
      </div>
    </div>
  )
}
