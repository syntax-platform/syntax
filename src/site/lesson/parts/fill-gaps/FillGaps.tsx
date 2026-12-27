// Fill the gaps in code or a sentence: how it is drawn. The rules are in the course package (lesson-types/fill-gaps), and how
// a tile is picked up and put down is core/useTiles.
import { useId, useMemo, type CSSProperties, type ReactNode } from 'react'
import { gapPieces, gapTiles, wrongGaps, type FillGapsAnswer, type FillGapsInput, type PageDoc } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { Built } from '../code/Built'
import { useReader } from '../code/CodeView'
import { lettersIn, linesOf, type CodeLine } from '../code/lines'
import { Cross, Tick } from '../core/Marks'
import { lineOf } from '../core/AnswerTile'
import { pieces, spoken } from '@syntax-platform/course/parts/core/text'
import { isTall, LANDS, Piece } from '../core/Piece'
import { Question } from '../core/Question'
import { Rich } from '../core/Rich'
import { useTiles } from '../core/useTiles'
import '../code/code.css'
import './fill-gaps.css'

const CLOSES = /^[,.;:!?)\]”"'’]+/

/** A tile of code. */
const Face = ({ says, live }: { says: string; live?: boolean }) => <span className="sx-tile-face" data-live={live ? '' : undefined}>{says}</span>

export function FillGapsPage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as FillGapsInput
  const { evaluation, value } = context.answer
  const spaces = (value as FillGapsAnswer | undefined) ?? input.answers.map(() => null)
  const id = useId()
  const tiles = useMemo(() => gapTiles(input), [input])
  const onlyFor = (id: string) => tiles.find(one => one.id === id)?.only
  const tall = !input.language && tiles.some(tile => pieces(tile.says).some(piece => piece.kind === 'maths' && isTall(piece.body)))
  const longest = Math.max(...tiles.map(tile => lineOf(tile.says)))
  /** The pieces of one hole are as wide as one another. One long word among short ones makes them no wider than a dozen letters. */
  const wideOf = (only?: number) => {
    const long = tiles.filter(tile => tile.only === only).map(tile => lineOf(tile.says))
    const most = Math.max(...long)
    return Math.min(...long) > most * .6 ? most : Math.min(12, most)
  }
  const says = (tile: string | null) => tiles.find(one => one.id === tile)?.says ?? ''
  const wrong = evaluation === 'incorrect-retry' ? wrongGaps(input, spaces) : []
  const mark = evaluation === 'correct' ? 'right' : evaluation === 'revealed' ? 'answer' : wrong.length ? 'wrong' : 'none'

  const lookOf = (at: number) => (mark === 'none' ? undefined : wrong.includes(at) ? 'again' : mark === 'answer' ? 'shown' : 'right')

  const { root, space, tray, carrying } = useTiles({
    spaces, tiles: tiles.map(tile => tile.id), onlyFor: input.instead ? onlyFor : undefined, once: true, locked: evaluation !== 'unsubmitted', judged: evaluation !== 'unsubmitted',
    lands: input.language ? undefined : LANDS,
    word: input.language ? says : tile => spoken(says(tile)), face: (tile, at) => input.language ? <Face says={says(tile)} live /> : <Piece live signed wide={wideOf(onlyFor(tile))} look={at === undefined ? undefined : lookOf(at) ?? 'picked'}><Rich text={says(tile)} /></Piece>,
    act: call => { context.act?.(call); context.cue?.('select') },
  })

  const filled = (put: readonly string[]) => gapPieces(input.text).map((piece, i) => piece + (put[i] ?? '')).join('')

  const gap = (at: number) => {
    const { button, live } = space(at)
    const look = lookOf(at)
    const said = look === 'again' ? ', not this one' : look ? ', right' : ''
    return (
      <button key={`gap-${at}`} {...button} data-look={look} style={{ '--turn': at } as CSSProperties} aria-label={button['aria-label'].replace('Space', 'Gap') + said}>
        {/* Every tile that may go here, unseen, in the same cell: a gap is as wide as the widest, so the text never shifts. */}
        <span className="sx-space-room" aria-hidden="true">{tiles.filter(tile => (tile.only ?? at) === at).map(tile => input.language ? <Face key={tile.id} says={tile.says} /> : <Piece key={tile.id} wide={wideOf(tile.only)}><Rich text={tile.says} /></Piece>)}</span>
        {live}
        {input.language && look ? <span className="sx-gap-sign" aria-hidden="true">{look === 'again' ? <Cross /> : <Tick />}</span> : null}
      </button>
    )
  }

  return (
    <div className="sx-gaps" data-code={input.language ? '' : undefined} data-keeps={!input.language && input.prompt.length < 130 ? '' : undefined} data-testid="page-fill-gaps">
      <Question id={id} text={input.prompt} />
      <div ref={root} className={`sx-tiles sx-part ${input.language ? '' : 'sx-tiles-solid'}`} style={{ '--longest': longest } as CSSProperties} data-mark={mark} data-tall={tall ? '' : undefined} data-carrying={carrying} role="group" aria-labelledby={id}>
      <p className="sx-page-said">{input.instead ? 'Each gap has words of its own. Press one to put it in, and the next gap opens. Press a gap to choose again.' : 'Press a tile to put it in the next open gap. Press a gap to choose it, or to take its tile out.'}</p>
      {input.language ? <Code input={input} gap={gap} wide={at => Math.max(...tiles.filter(tile => (tile.only ?? at) === at).map(tile => tile.says.length))} /> : (
        <p className="sx-gaps-text sx-tiles-board" data-short={input.text.length < 90 ? '' : undefined}>
          {/* A comma or full stop stays with the gap before it, and never starts a line. */}
          {gapPieces(input.text).map((piece, i, all) => {
            const closes = i < spaces.length ? CLOSES.exec(all[i + 1]!)?.[0] : undefined
            return <span key={i}><Rich text={i ? piece.replace(CLOSES, '') : piece} />{i < spaces.length ? <span className="sx-gap-held">{gap(i)}{closes}</span> : null}</span>
          })}
        </p>
      )}
      {tray}
      </div>
      {input.language ? <Built language={input.language} right={filled(input.answers)} code={evaluation === 'unsubmitted' ? null : filled(evaluation === 'revealed' ? input.answers : spaces.map(says))} /> : null}
    </div>
  )
}

const Bits = ({ bits }: { bits: CodeLine['runs'][number]['bits'] }) => <span>{bits.map((bit, i) => <span key={i} className={bit.tone && `sx-tok-${bit.tone}`}>{bit.text}</span>)}</span>
/** The one or two signs that end a line after a gap. They stay with it, and never start a line. */
const isEnd = (runs: CodeLine['runs'], i: number) => i > 0 && i === runs.length - 1 && runs[i]!.mark === undefined && runs[i - 1]!.mark !== undefined && runs[i]!.bits.map(bit => bit.text).join('').length <= 2

/** The program with its gaps, in the look code has everywhere. Its colours are read from the finished program. */
function Code({ input, gap, wide }: { input: FillGapsInput; gap: (at: number) => ReactNode; wide: (at: number) => number }) {
  const read = useReader(input.language)
  const { code, marks } = useMemo(() => {
    let code = ''
    const marks = gapPieces(input.text).flatMap((piece, index) => {
      const from = code.length + piece.length
      code += piece + (input.answers[index] ?? '')
      return index < input.answers.length ? [{ index, from, to: code.length }] : []
    })
    return { code, marks }
  }, [input])
  const lines = useMemo(() => linesOf(code, read?.(code) ?? [], marks), [code, marks, read])
  return (
    <div className="sx-code-panel" style={{ '--digits': String(lines.length).length, '--letters': lettersIn(lines, wide) } as CSSProperties} role="group" aria-label="Program code">
      <div className="sx-code-body">
        {lines.map(line => (
          <div key={line.number} className="sx-code-line" style={{ '--indent': line.indent } as CSSProperties}>
            <span className="sx-code-number" aria-hidden="true">{line.number}</span>
            <code>
              {line.runs.map((run, i, all) => {
                if (run.mark === undefined) return isEnd(all, i) ? null : <Bits key={i} bits={run.bits} />
                return isEnd(all, i + 1) ? <span key={i} className="sx-gap-held">{gap(run.mark)}<Bits bits={all[i + 1]!.bits} /></span> : gap(run.mark)
              })}
              {line.empty ? '\n' : null}
            </code>
          </div>
        ))}
      </div>
    </div>
  )
}
