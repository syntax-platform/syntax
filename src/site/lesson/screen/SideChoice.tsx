import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import type { QuestionSide } from '../../settings/settingsModel'
import type { Sides } from './fit'
import './sideChoice.css'

const SIDES: readonly { side: QuestionSide; name: string }[] = [
  { side: 'left', name: 'On the Left' },
  { side: 'top', name: 'On Top' },
  { side: 'right', name: 'On the Right' },
]

/** Why the choice changes nothing on the page that is open. */
const WHY_NOT: Record<Exclude<Sides, 'all' | 'beside'>, string> = {
  narrow: 'Needs a Wider Screen',
  code: 'Code Stays on the Left',
  already: 'Already on the Left',
  none: 'Not on This Page',
}

/** A page of a lesson, drawn small: what is asked, two answers, and the picture. */
function PageDrawn({ side }: { side: QuestionSide }) {
  const top = side === 'top'
  const [words, picture] = top ? [34, 34] : side === 'left' ? [10, 58] : [70, 10]
  return (
    <svg viewBox="0 0 116 74" aria-hidden="true">
      <rect className="sx-side-asked" x={words} y={top ? 8 : 12} width={top ? 48 : 36} height="4" rx="2" />
      {top ? null : <rect className="sx-side-asked" x={words} y="20" width="24" height="4" rx="2" />}
      {(top ? [50, 60] : [32, 43]).map(y => <rect key={y} className="sx-side-answer" x={words} y={y} width={top ? 48 : 36} height={top ? 6 : 8} rx="2.5" />)}
      <g transform={`translate(${picture} ${top ? 17 : 12})`}>
        <rect className="sx-side-picture" width="48" height={top ? 28 : 50} rx="5" />
        <path className="sx-side-line" d={top ? 'M7 21C18 20 21 8 41 7' : 'M7 41C20 39 21 11 41 9'} />
      </g>
    </svg>
  )
}

/** Where the question stands to its picture. Pressing one shows it on the page behind the menu, which stays open. The third
 *  is reached with the arrow, or by swiping. */
export function SideChoice({ side, sides, onChange }: { side: QuestionSide; sides: Sides; onChange: (side: QuestionSide) => void }) {
  const row = useRef<HTMLDivElement>(null)
  const [end, setEnd] = useState(false)
  const why = sides === 'all' || sides === 'beside' ? null : WHY_NOT[sides]
  /** Where the question of this page really stands: one that is never on top has it at the right. */
  const now = side === 'top' && sides === 'beside' ? 'right' : side
  const go = (to: 'start' | 'end', slides = true) => row.current?.scrollTo?.({ left: to === 'end' ? row.current.scrollWidth : 0, behavior: slides && !prefersReducedMotion() ? 'smooth' : 'instant' })
  const opens = useRef(now === 'right')
  useLayoutEffect(() => { if (opens.current) go('end', false) }, [])

  const across = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const open = [...event.currentTarget.querySelectorAll<HTMLElement>('.sx-side-one:not(:disabled)')]
    open[open.indexOf(document.activeElement as HTMLElement) + (event.key === 'ArrowLeft' ? -1 : 1)]?.focus()
  }
  return (
    <div className="sx-side" role="group" aria-label="Question" aria-disabled={why ? true : undefined} data-testid="lesson-menu-side">
      <p className="sx-side-name">Question{why ? <span>{why}</span> : null}</p>
      <div className="sx-side-room">
        <div
          className="sx-side-row"
          data-end={end || undefined}
          ref={row}
          onKeyDown={across}
          onScroll={event => {
            const { scrollLeft, scrollWidth, clientWidth } = event.currentTarget
            setEnd(scrollLeft > (scrollWidth - clientWidth) / 2)
          }}
        >
          {SIDES.map(one => (
            <button
              key={one.side}
              type="button"
              role="menuitemradio"
              aria-checked={!why && now === one.side}
              disabled={why !== null || (one.side === 'top' && sides === 'beside')}
              className="sx-side-one"
              data-testid={`lesson-menu-${one.side}`}
              onClick={() => { if (side !== one.side) onChange(one.side) }}
            >
              <PageDrawn side={one.side} />
              <span>{one.name}</span>
            </button>
          ))}
        </div>
        {/* The keys go along the row by themselves, so the arrow is only for the mouse. */}
        <button type="button" className="sx-side-arrow" data-end={end || undefined} tabIndex={-1} aria-hidden="true" onClick={() => go(end ? 'start' : 'end')} data-testid="lesson-menu-more-sides">
          {end ? <ChevronLeft size={16} strokeWidth={2.4} /> : <ChevronRight size={16} strokeWidth={2.4} />}
        </button>
      </div>
    </div>
  )
}
