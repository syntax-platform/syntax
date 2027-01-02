// One number the learner slides, on every page that has one. The browser's own slider is there for the keyboard and for
// whoever hears the page; the hand takes hold of the handle that is drawn.
import { useId, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { HANDLE, HandleFace, type Sign } from './Handle'
import { useHold, type HoldCue } from './useHold'
import { snap } from './stepping'
import './slider.css'

export interface SliderProps {
  label: string
  /** What the help calls it. */
  called?: string
  /** The number as it is read. */
  says: string
  min: number
  max: number
  step: number
  value: number
  disabled: boolean
  using?: boolean
  cue?: HoldCue
  sign?: Sign
  onChange(value: number): void
  /** True when the learner takes hold of it, false when they leave it. */
  onUse?(using: boolean): void
  /** What stands at its two ends: buttons for one step. */
  before?: ReactNode
  after?: ReactNode
}

/** With no more stops than this each is seen. */
export const SEEN = 13
/** As near as this to the middle of the handle, a press takes it where it is. Further off, it comes to the finger. */
const NEAR = 30

export function Slider({ label, called, says, min, max, step, value, disabled, using, cue, sign, onChange, onUse, before, after }: SliderProps) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const long = useRef(1)
  const stops = { value: { min, max, step } }
  const count = Math.round((max - min) / step) + 1
  const part = (value - min) / (max - min)
  const read = ({ x }: { x: number }) => ({ value: min + (x / long.current) * (max - min) })
  /** The ring round the handle is for the keys alone. */
  const [byHand, setByHand] = useState(false)
  const { held, lean, take, put } = useHold({ stops, values: { value }, read, at: { x: part * long.current, y: 0 }, way: 'x', locked: disabled, cue, onChange: next => onChange(next.value!) })

  /** Where a press is along the track, and how far that is from the handle. */
  const along = (event: { clientX: number; currentTarget: HTMLElement }) => {
    const box = event.currentTarget.getBoundingClientRect()
    long.current = Math.max(1, box.width - HANDLE)
    const x = event.clientX - box.left - HANDLE / 2
    return { x, near: Math.abs(x - part * long.current) < NEAR }
  }
  const goTo = (x: number) => put({ value: snap(read({ x }).value, stops.value) })
  const press = (event: PointerEvent<HTMLElement>) => {
    if (disabled || event.button > 0) return
    // The keys go on from where the hand left it.
    event.preventDefault()
    setByHand(true)
    input.current?.focus({ preventScroll: true })
    onUse?.(true)
    const { x, near } = along(event)
    const mouse = event.pointerType === 'mouse'
    // A finger on the track may be about to scroll the page, so it only counts once it goes sideways or is let go.
    if (!near && mouse) goTo(x)
    take(event, { x: near ? part * long.current : x, y: 0 }, 1, mouse || near ? 'held' : 'sideways')
  }
  return (
    <div className="sx-slider" data-part={called} data-using={using || undefined} data-stops={count <= SEEN ? '' : undefined} data-disabled={disabled || undefined} style={{ '--at': part } as CSSProperties}>
      <label className="sx-slider-name" htmlFor={id}>{label}</label>
      <output className="sx-slider-value" htmlFor={id}>{says}</output>
      <span className="sx-slider-row">
        {before}
        <span className="sx-slider-track" data-held={held || undefined} data-by-hand={byHand || undefined} onPointerDown={press} onClick={event => { if (disabled) return; const { x, near } = along(event); if (!near) goTo(x) }}>
          <input
            ref={input}
            id={id}
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            disabled={disabled}
            aria-valuetext={says}
            onChange={event => put({ value: Number(event.target.value) })}
            onKeyDown={() => setByHand(false)}
            onFocus={() => onUse?.(true)}
            onBlur={() => { setByHand(false); onUse?.(false) }}
          />
          <span className="sx-slider-line" aria-hidden="true"><i /></span>
          {count <= SEEN ? <span className="sx-slider-stops" aria-hidden="true">{Array.from({ length: count }, (_, i) => <i key={i} />)}</span> : null}
          <span className="sx-slider-hand" data-held={held || undefined} data-locked={disabled || undefined} aria-hidden="true"><HandleFace lean={lean} sign={sign} /></span>
        </span>
        {after}
      </span>
    </div>
  )
}
