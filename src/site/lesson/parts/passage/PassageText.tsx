// The words of a passage, drawn once for reading and for looking back. Every sentence or line is a piece with its
// number, so a page, a place and a mark all mean the same piece on any screen.
import { memo, type ReactNode } from 'react'
import type { MarkedPart, Passage, PassageInput } from '@syntax-platform/course'
import { Rich } from '../core/Rich'

/** How often a poem's lines are numbered. */
const EVERY = 5
/** What must not be cut in two by a mark. */
const RICH = /[$`*[\]]/

export function Words({ text, marked }: { text: string; marked?: MarkedPart[] }): ReactNode {
  if (!marked?.length) return <Rich text={text} />
  if (RICH.test(text)) return <mark><Rich text={text} /></mark>
  const out: ReactNode[] = []
  let at = 0
  for (const { from, to } of [...marked].sort((a, b) => a.from - b.from)) {
    if (from > at) out.push(<Rich key={at} text={text.slice(at, from)} />)
    if (to > at) out.push(<mark key={`mark-${from}`}><Rich text={text.slice(Math.max(at, from), to)} /></mark>)
    at = Math.max(at, to)
  }
  return [...out, <Rich key={at} text={text.slice(at)} />]
}

export function PassageHead({ input, as: Title = 'h2' }: { input: PassageInput; as?: 'h2' | 'p' }) {
  const { title, author, source } = input
  if (!title && !author && !source) return null
  return (
    <div className="sx-passage-head" data-passage-head="">
      {title ? <Title className="sx-passage-title"><Rich text={title} /></Title> : null}
      {author || source ? (
        <p className="sx-passage-by">{author ? <span className="sx-passage-author">{author}</span> : null}{source ? <span>{source}</span> : null}</p>
      ) : null}
    </div>
  )
}

export const PassageText = memo(function PassageText({ passage, marked = [] }: { passage: Passage; marked?: readonly MarkedPart[] }) {
  const inPiece = (n: number) => marked.filter(part => part.piece === n)
  return (
    <>
      {passage.blocks.map(({ kind, from, to, line }, b) => {
        const pieces = passage.pieces.slice(from, to)
        if (kind === 'heading') return <h3 key={b} className="sx-passage-heading" data-block={b}><span data-piece={from}><Rich text={pieces[0]!.text} /></span></h3>
        if (kind === 'words') {
          return <p key={b} dir="auto" data-block={b}>{pieces.map(({ text }, i) => <span key={i} data-piece={from + i}><Words text={text} marked={inPiece(from + i)} /></span>)}</p>
        }
        return (
          <p key={b} className="sx-passage-lines" data-block={b}>
            {pieces.map(({ text }, i) => (
              <span key={i} className="sx-passage-line" data-piece={from + i}>
                {line !== undefined && (line + i) % EVERY === 0 ? <span className="sx-passage-number" aria-hidden="true">{line + i}</span> : null}
                <Words text={text} marked={inPiece(from + i)} />
              </span>
            ))}
          </p>
        )
      })}
    </>
  )
})
