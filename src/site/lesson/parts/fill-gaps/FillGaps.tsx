// Fill the gaps in code or a sentence: how it is drawn. The rules are in the course package (kinds/fill-gaps), and how
// a tile is picked up and put down is core/useTiles.
import { useId, useMemo, type CSSProperties } from 'react'
import { gapPieces, gapTiles, wrongGaps, type FillGapsAnswer, type FillGapsInput, type PageDoc } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { Built } from '../code/Built'
import { useReader } from '../code/CodeView'
import { linesOf } from '../code/lines'
import { Cross, Tick } from '../core/Marks'
import { lineOf } from '../core/AnswerTile'
import { Question } from '../core/Question'
import { Rich } from '../core/Rich'
import { useTiles } from '../core/useTiles'
import '../code/code.css'
import './fill-gaps.css'

const CLOSES = /^[,.;:!?)\]”"'’]+/

const Face = ({ says, live }: { says: string; live?: boolean }) => <span className="sx-tile-face" data-live={live ? '' : undefined}>{says}</span>

export function FillGapsPage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as FillGapsInput
  const { evaluation, value } = context.answer
  const spaces = (value as FillGapsAnswer | undefined) ?? input.answers.map(() => null)
  const id = useId()
  const tiles = useMemo(() => gapTiles(input), [input])
  const onlyFor = (id: string) => tiles.find(one => one.id === id)?.only
  const longest = Math.max(...tiles.map(tile => lineOf(tile.says)))
  const says = (tile: string | null) => tiles.find(one => one.id === tile)?.says ?? ''
  const wrong = evaluation === 'incorrect-retry' ? wrongGaps(input, spaces) : []
  const mark = evaluation === 'correct' ? 'right' : evaluation === 'revealed' ? 'answer' : wrong.length ? 'wrong' : 'none'

  const { root, space, tray, carrying } = useTiles({
    spaces, tiles: tiles.map(tile => tile.id), onlyFor: input.instead ? onlyFor : undefined, clears: Boolean(input.language), once: true, locked: evaluation !== 'unsubmitted', judged: evaluation !== 'unsubmitted',
    word: says, face: tile => <Face says={says(tile)} live />,
    act: call => { context.act?.(call); context.cue?.('select') },
  })

  const filled = (put: readonly string[]) => gapPieces(input.text).map((piece, i) => piece + (put[i] ?? '')).join('')

  const gap = (at: number) => {
    const { button, live } = space(at)
    const look = mark === 'none' ? undefined : wrong.includes(at) ? 'again' : mark === 'answer' ? 'shown' : 'right'
    const said = look === 'again' ? ', not this one' : look ? ', right' : ''
    return (
      <button key={`gap-${at}`} {...button} data-look={look} aria-label={button['aria-label'].replace('Space', 'Gap') + said}>
        {/* Every tile that may go here, unseen, in the same cell: a gap is as wide as the widest, so the text never shifts. */}
        <span className="sx-space-room" aria-hidden="true">{tiles.filter(tile => (tile.only ?? at) === at).map(tile => <Face key={tile.id} says={tile.says} />)}</span>
        {live}
        {look ? <span className="sx-gap-sign" aria-hidden="true">{look === 'again' ? <Cross /> : <Tick />}</span> : null}
      </button>
    )
  }

  return (
    <div className="sx-gaps" data-code={input.language ? '' : undefined} data-testid="page-fill-gaps">
      <Question id={id} text={input.prompt} />
      <div ref={root} className="sx-tiles sx-part" style={{ '--longest': longest } as CSSProperties} data-mark={mark} data-carrying={carrying} role="group" aria-labelledby={id}>
      <p className="sx-page-said">{input.instead ? 'Each gap has words of its own. Press one to put it in, and the next gap opens. Press a gap to choose again.' : 'Press a tile to put it in the next open gap. Press a gap to choose it, or to take its tile out.'}</p>
      {input.language ? <Code input={input} gap={gap} /> : (
        <p className="sx-gaps-text">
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

/** The program with its gaps, in the look code has everywhere. Its colours are read from the finished program. */
function Code({ input, gap }: { input: FillGapsInput; gap: (at: number) => React.ReactNode }) {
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
    <div className="sx-code-panel" style={{ '--digits': String(lines.length).length } as CSSProperties} role="group" aria-label="Program code">
      <div className="sx-code-body">
        {lines.map(line => (
          <div key={line.number} className="sx-code-line" style={{ '--indent': line.indent } as CSSProperties}>
            <span className="sx-code-number" aria-hidden="true">{line.number}</span>
            <code>
              {line.runs.map((run, i) => run.mark !== undefined ? gap(run.mark) : (
                <span key={i}>{run.bits.map((bit, j) => <span key={j} className={bit.tone && `sx-tok-${bit.tone}`}>{bit.text}</span>)}</span>
              ))}
              {line.empty ? '\n' : null}
            </code>
          </div>
        ))}
      </div>
    </div>
  )
}
