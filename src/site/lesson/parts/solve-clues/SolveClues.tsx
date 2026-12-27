// Work out from clues where each thing goes: how it is drawn. The clues are read and solved in the course package
// (lesson-types/solve-clues), and how a tile is picked up and put down is core/useTiles.
import { useId, useMemo, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { brokenClues, thingTiles, type PageDoc, type SolveCluesAnswer, type SolveCluesInput } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import type { TileLook } from '../core/AnswerTile'
import { Question } from '../core/Question'
import { Sign } from '../core/Sign'
import { useTiles } from '../core/useTiles'
import '../choose-many/pieces.css'
import './solve-clues.css'

const Face = ({ says, live, look, lands }: { says: string; live?: boolean; look?: TileLook; lands?: boolean }) => <span className="sx-tile-face sx-solid" data-live={live ? '' : undefined} data-look={look} data-lands={lands ? '' : undefined}><span>{says}</span></span>

/** The names in a clue, whole and the longest first, so "Ana" is not found in "Ana Maria" or in "Banana". */
function namesIn(clue: string, things: readonly string[]): { at: number; words: string; thing: string }[] {
  const called = things.map(thing => ({ thing, words: thing.toLowerCase().replace(/^the | *\([^)]*\)/g, '').trim() })).filter(one => one.words).sort((a, b) => b.words.length - a.words.length)
  if (!called.length) return []
  const list = called.map(one => one.words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  return [...clue.matchAll(new RegExp(`(^|[^\\p{L}\\p{N}])((?:the )?(${list}))(?![\\p{L}\\p{N}])`, 'giu'))].map(([, before = '', words = '', name = ''], i, all) => (
    { at: all[i]!.index + before.length, words, thing: called.find(one => one.words === name.toLowerCase())!.thing }
  ))
}

/** A clue with its names set apart, so it is found again by who it is about. */
function Clue({ says, things }: { says: string; things: readonly string[] }) {
  const names = namesIn(says, things)
  return <>{names.map(({ at, words }, i) => {
    const end = names[i - 1] ? names[i - 1]!.at + names[i - 1]!.words.length : 0
    return <span key={at}>{says.slice(end, at)}<b>{words}</b></span>
  })}{says.slice(names.length ? names.at(-1)!.at + names.at(-1)!.words.length : 0)}</>
}

/** From the first piece that turns green to the last, in ms. The clues are ticked off in the same time. */
const TURNS = 210
const turn = (i: number, of: number) => ({ '--wait': `${Math.round(of > 1 ? (i / (of - 1)) * TURNS : 0)}ms` }) as CSSProperties

const longestOf = (words: readonly string[]) => Math.max(3, ...words.map(word => word.length))
const wordsOf = (names: readonly string[]) => names.flatMap(name => name.split(/[\s-]+/))

/** How many loose pieces lie in a row, so that all are as wide as one another: at most `four` letters for four, `three` for
 *  three. Five are one row where they are short enough, and not four with one left over. */
function inRow(things: readonly string[], five: number, four: number, three: number) {
  const longest = longestOf(things)
  if (things.length === 5 && longest <= five) return 5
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

  const doubted = broken.flatMap(i => namesIn(input.clues[i]!, input.things).map(name => name.thing))
  const lookOf = (tile: string): TileLook | undefined =>
    !board.includes(tile) ? undefined : mark === 'right' ? 'right' : mark === 'answer' ? 'shown' : doubted.includes(tile) ? 'again' : 'picked'

  const sizes = { '--row': inRow(input.things, 4, 6, 11), '--row-wide': inRow(input.things, 6, 8, 15), '--name-long': longestOf(input.things), '--word': longestOf(wordsOf(input.things)), '--place': `${longestOf(input.places)}ch`, '--place-long': longestOf(input.places), '--place-word': longestOf(wordsOf(input.places)) } as CSSProperties

  /** The piece that came onto the board last, from under it. One that only changes its place is blue already. */
  const [landed, setLanded] = useState('')

  const { root, space, tray, carrying } = useTiles({
    spaces: board, tiles: tiles.map(tile => tile.id), once: true, locked, judged: evaluation !== 'unsubmitted',
    word: tile => tile ?? '', face: tile => <Face says={tile} live look={lookOf(tile)} lands={tile === landed} />,
    act: call => { setLanded(call.action === 'place' ? String(call.tile) : ''); context.act?.(call); context.cue?.('select') },
  })

  return (
    <div className="sx-clues" data-long={longestOf(input.things) > 18 ? '' : undefined} data-full={board.includes(null) ? undefined : ''} data-keeps={input.prompt.length < 130 ? '' : undefined} data-testid="page-solve-clues" style={sizes}>
      <Question id={id} text={input.prompt} />
      <ul className="sx-clues-list" aria-label="Clues">
        {input.clues.map((clue, i) => {
          const look = mark === 'none' ? undefined : mark === 'answer' ? 'shown' : broken.includes(i) ? 'again' : 'right'
          return (
            <li key={i} data-look={look} style={turn(i, input.clues.length)}>
              <button type="button" className="sx-clue" disabled={look !== undefined} aria-pressed={look ? undefined : used.includes(i)} tabIndex={i === stop ? 0 : -1}
                title={look ? undefined : used.includes(i) ? 'Used' : 'Mark as Used'} onFocus={() => setStop(i)} onKeyDown={e => goOn(e, i)}
                onClick={() => setUsed(now => (now.includes(i) ? now.filter(one => one !== i) : [...now, i]))}>
                <i aria-hidden="true">{look || used.includes(i) ? <Sign of={look === 'again' ? 'cross' : 'tick'} /> : null}</i>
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
