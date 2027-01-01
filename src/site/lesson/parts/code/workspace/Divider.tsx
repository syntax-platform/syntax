// The line between two sides of a screen. It is dragged, or moved with the arrow keys, and stays where it was put.
import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import './divider.css'

export interface DividerProps {
  /** The way it moves. */
  way: 'across' | 'down'
  label: string
  /** How much the part before it has, in hundredths, or the part after it when `flip` is set. */
  at: number
  /** The part that `at` measures stands after the divider. */
  flip?: boolean
  least: number
  most: number
  usual: number
  onMove(at: number, done: boolean): void
}

const STEP = 2

export function Divider({ way, label, at, flip = false, least, most, usual, onMove }: DividerProps) {
  const sign = flip ? -1 : 1
  const held = useRef<{ from: number; size: number; at: number } | null>(null)
  const last = useRef(at)
  const move = (to: number, done: boolean) => {
    last.current = Math.min(most, Math.max(least, to))
    onMove(last.current, done)
  }
  const pointAt = (event: PointerEvent) => (way === 'across' ? event.clientX : event.clientY)
  const drop = (event: PointerEvent<HTMLElement>) => {
    if (!held.current) return
    held.current = null
    delete event.currentTarget.dataset.held
    onMove(last.current, true)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const [less, more] = way === 'across' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
    const to = { [less]: at - STEP * sign, [more]: at + STEP * sign, Home: least, End: most }[event.key]
    if (to === undefined) return
    event.preventDefault()
    event.stopPropagation()
    move(to, true)
  }
  return (
    // A separator that can be moved takes the focus, as the ARIA pattern for a window splitter says.
    <div role="separator" className="sx-work-divider" data-way={way} data-testid={`work-divider-${way}`} aria-label={label} aria-orientation={way === 'across' ? 'vertical' : 'horizontal'}
      aria-valuenow={Math.round(at)} aria-valuemin={least} aria-valuemax={most} tabIndex={0}
      onKeyDown={onKeyDown} onDoubleClick={() => move(usual, true)}
      onPointerDown={event => {
        if (event.button) return
        // The keyboard stays where it was: taking it here would show a focus nobody asked for.
        event.preventDefault()
        const box = event.currentTarget.parentElement!.getBoundingClientRect()
        held.current = { from: pointAt(event), size: way === 'across' ? box.width : box.height, at }
        last.current = at
        event.currentTarget.setPointerCapture(event.pointerId)
        event.currentTarget.dataset.held = ''
      }}
      onPointerMove={event => { if (held.current) move(held.current.at + sign * (pointAt(event) - held.current.from) / held.current.size * 100, false) }}
      onPointerUp={drop} onPointerCancel={drop} onLostPointerCapture={drop} />
  )
}
