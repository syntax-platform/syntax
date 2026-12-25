// Words in parts beside a picture. The part that is read lights what it speaks of: the first when the page opens, the
// others by moving over them, tapping them, or the arrow keys.
import { useState, type ReactNode } from 'react'
import { partInWords, type PageContent, type PartName, type TextPart } from '@syntax-platform/course'
import { Rich } from './Rich'
import './said-parts.css'

interface Props {
  parts: readonly TextPart[]
  title?: ReactNode
  figure?: Extract<PageContent, { figure: unknown }>['figure']
  picture?: (lit: PartName | null) => ReactNode
}

const nameOf = ({ on, nth }: TextPart): PartName | null => (on ? { on, nth } : null)

export function SaidParts({ parts, title, figure, picture }: Props) {
  const [read, setRead] = useState(0)
  return (
    <div className="sx-said" data-testid="page-said">
      {picture?.(nameOf(parts[Math.min(read, parts.length - 1)]!))}
      <div className="sx-page-text" data-testid="page-text" onKeyDown={event => {
        const by = { ArrowDown: 1, ArrowUp: -1 }[event.key]
        if (!by) return
        event.preventDefault()
        setRead(now => Math.max(0, Math.min(parts.length - 1, now + by)))
      }}>
        {title}
        {parts.map((part, i) => {
          const name = nameOf(part)
          const heard = figure && name && partInWords(figure, name)
          return (
            <button key={i} type="button" className="sx-said-part" aria-pressed={i === read} onClick={() => setRead(i)} onFocus={() => setRead(i)} onPointerEnter={event => { if (event.pointerType === 'mouse') setRead(i) }}>
              {heard ? <span className="sx-sr">{heard}. </span> : null}
              <Rich text={part.say} />
            </button>
          )
        })}
      </div>
    </div>
  )
}
