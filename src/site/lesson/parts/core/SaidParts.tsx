// Words in parts beside a picture. The part that is read lights what it speaks of. They come one after another, by the
// lesson's own button, so the light is seen to go from place to place. One that is there is lit again by moving over it,
// tapping it, or the arrow keys.
import { useLayoutEffect, useState, type ReactNode } from 'react'
import { partInWords, type PageContent, type PartName, type TextPart } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { Rich } from './Rich'
import './said-parts.css'

interface Props {
  parts: readonly TextPart[]
  title?: ReactNode
  figure?: Extract<PageContent, { figure: unknown }>['figure']
  picture?: (lit: PartName | null) => ReactNode
  /** Left out where the page stands outside a lesson, and then all its words are there at once. */
  onTurn?: PageContext['onTurn']
}

const nameOf = ({ on, nth }: TextPart): PartName | null => (on ? { on, nth } : null)
/** How many are there once this many have come. A last part that lights nothing comes with the one before it. */
const withLast = (parts: readonly TextPart[], count: number) =>
  count >= parts.length - 1 && !parts.at(-1)?.on ? parts.length : Math.min(count, parts.length)

/** Pages read to their end since Syntax was opened. On one of them all is there at once. */
const readBefore = new Set<string>()

export function SaidParts({ parts, title, figure, picture, onTurn }: Props) {
  const key = JSON.stringify([figure, parts])
  const [first] = useState(() => (!onTurn || readBefore.has(key) ? parts.length : withLast(parts, 1)))
  const [count, setCount] = useState(first)
  const [read, setRead] = useState(0)
  /** The first of those that came with the last press. */
  const [came, setCame] = useState<number | null>(null)
  const there = onTurn ? Math.min(count, parts.length) : parts.length
  const all = there === parts.length

  useLayoutEffect(() => {
    onTurn?.({ place: null, came: [came ?? 0, there], back: null, next: all ? null : () => { setRead(there); setCame(there); setCount(withLast(parts, there + 1)) } })
  }, [onTurn, all, came, there, parts])
  useLayoutEffect(() => () => onTurn?.(null), [onTurn])
  useLayoutEffect(() => { if (all && onTurn) readBefore.add(key) }, [all, key, onTurn])

  const heard = (part: TextPart) => {
    const name = nameOf(part)
    const words = figure && name && partInWords(figure, name)
    return words ? <span className="sx-sr">{words}. </span> : null
  }
  const words = (from: number, to: number) => parts.slice(from, to).map((part, at) => {
    const i = from + at
    return (
      <button key={i} type="button" className="sx-said-part" data-leaves-enter="" data-coming={i >= there || undefined} data-came={(i >= first && i < there) || undefined} aria-pressed={i === read}
        onClick={() => setRead(i)} onFocus={() => setRead(i)} onPointerEnter={event => { if (event.pointerType === 'mouse') setRead(i) }}>
        {heard(part)}
        <Rich text={part.say} />
      </button>
    )
  })
  // A program is part of what is said: a sentence, the program, and then what it shows.
  const story = figure?.type === 'program' && !!picture
  const shown = picture?.(nameOf(parts[Math.min(read, there - 1)]!))
  return (
    <div className="sx-said" data-testid="page-said" data-story={story || undefined} data-reads={story || undefined} onKeyDown={event => {
      const by = { ArrowDown: 1, ArrowUp: -1 }[event.key]
      if (!by) return
      event.preventDefault()
      setRead(now => Math.max(0, Math.min(there - 1, now + by)))
    }}>
      {story ? <div className="sx-page-text">{title}{words(0, 1)}</div> : null}
      {shown}
      <div className="sx-page-text" data-testid="page-text">
        {story ? null : title}
        {words(story ? 1 : 0, parts.length)}
        <div className="sx-sr" role="status">
          {came !== null ? parts.slice(came, there).map((part, i) => <p key={i}>{heard(part)}<Rich text={part.say} /></p>) : null}
        </div>
      </div>
    </div>
  )
}
