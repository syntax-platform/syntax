// Work out from clues where each thing goes: how it is drawn. The clues are read and solved in the course package
// (kinds/solve-clues), and how a tile is picked up and put down is core/useTiles.
import { useId, useMemo, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { brokenClues, thingTiles, type PageDoc, type SolveCluesAnswer, type SolveCluesInput } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import type { TileLook } from '../core/AnswerTile'
import { Question } from '../core/Question'
import { Sign } from '../core/Sign'
import { useTiles } from '../core/useTiles'
import '../choose-many/pieces.css'
import './solve-clues.css'

const Face = ({ says, live, look }: { says: string; live?: boolean; look?: TileLook }) => <span className="sx-tile-face sx-solid" data-live={live ? '' : undefined} data-look={look}><span>{says}</span></span>

const called = (thing: string) => thing.toLowerCase().replace(/^the | *\([^)]*\)/g, '')
/** The things a clue speaks of, by the words it uses for them. */
const named = (clue: string, things: readonly string[]) => things.filter(thing => clue.toLowerCase().includes(called(thing)))

/** A clue with its names set apart, so it is found again by who it is about. */
function Clue({ says, things }: { says: string; things: readonly string[] }) {
  const names = things.map(called).filter(Boolean).sort((a, b) => b.length - a.length).map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return says.split(new RegExp(`(${names.join('|')})`, 'i')).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))
}

/** From the first piece that turns green to the last, in ms. The clues are ticked off in the same time. */
const TURNS = 210
const turn = (i: number, of: number) => ({ '--wait': `${Math.round(of > 1 ? (i / (of - 1)) * TURNS : 0)}ms` }) as CSSProperties

const longestOf = (words: readonly string[]) => Math.max(3, ...words.map(word => word.length))
const wordsOf = (names: readonly string[]) => names.flatMap(name => name.split(/[\s-]+/))

/** How many loose pieces lie in a row, so that all are as wide as one another: at most `four` letters for four, `three` for three. */
function inRow(things: readonly string[], four: number, three: number) {
  const longest = longestOf(things)
  const most = longest <= four ? 4 : longest <= three ? 3 : 2
  return things.length === 4 && most === 3 ? 2 : Math.min(most, things.length)
}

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

  /** Clues the learner has marked as used, for themselves alone. The list is one stop for Tab, and the arrows go through it. */
  const [used, setUsed] = useState<readonly number[]>([])
  const [stop, setStop] = useState(0)
  const goOn = (e: KeyboardEvent<HTMLElement>, i: number) => {
    const to = i + (e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0)
    if (to === i) return
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.closest('ul')?.querySelectorAll('button')[to]?.focus()
  }

  const doubted = broken.flatMap(i => named(input.clues[i]!, input.things))
  const lookOf = (tile: string): TileLook | undefined =>
    !board.includes(tile) ? undefined : mark === 'right' ? 'right' : mark === 'answer' ? 'shown' : doubted.includes(tile) ? 'again' : 'picked'

  const sizes = { '--row': inRow(input.things, 6, 11), '--row-wide': inRow(input.things, 8, 15), '--name-long': longestOf(input.things), '--word': longestOf(wordsOf(input.things)), '--place': `${longestOf(input.places)}ch`, '--place-word': longestOf(wordsOf(input.places)) } as CSSProperties

  const { root, space, tray, carrying } = useTiles({
    spaces: board, tiles: tiles.map(tile => tile.id), once: true, locked, judged: evaluation !== 'unsubmitted',
    word: tile => tile ?? '', face: tile => <Face says={tile} live look={lookOf(tile)} />,
    act: call => { context.act?.(call); context.cue?.('select') },
  })

  return (
    <div className="sx-clues" data-long={longestOf(input.things) > 18 ? '' : undefined} data-full={board.includes(null) ? undefined : ''} data-testid="page-solve-clues" style={sizes}>
      <Question id={id} text={input.prompt} />
      <ul className="sx-clues-list" aria-label="Clues">
        {input.clues.map((clue, i) => {
          const look = mark === 'none' ? undefined : mark === 'answer' ? 'shown' : broken.includes(i) ? 'again' : 'right'
          return (
            <li key={i} data-look={look} style={turn(i, input.clues.length)}>
              <button type="button" className="sx-clue" disabled={look !== undefined} aria-pressed={look ? undefined : used.includes(i)} tabIndex={i === stop ? 0 : -1}
                title={look ? undefined : used.includes(i) ? 'Used' : 'Mark as Used'} onFocus={() => setStop(i)} onKeyDown={e => goOn(e, i)}
                onClick={() => setUsed(now => (now.includes(i) ? now.filter(one => one !== i) : [...now, i]))}>
                {look || used.includes(i) ? <Sign of={look === 'again' ? 'cross' : 'tick'} /> : <i aria-hidden="true" />}
                <span><Clue says={clue} things={input.things} />{look ? <span className="sx-page-said">{look === 'again' ? ', not true yet' : ', true'}</span> : null}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <div ref={root} className="sx-tiles sx-part" data-mark={mark} data-carrying={carrying} role="group" aria-labelledby={id}>
        <p className="sx-page-said">Press a tile to put it in the next open place. Press a place to choose it, or to take its tile out.</p>
        <ol className="sx-clues-board">
          {input.places.map((place, i) => {
            const { button, live } = space(i)
            return (
              <li key={place} style={turn(i, input.places.length)}>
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
