// One number the learner slides: the graph's sliders and every other page's are this. The browser's own slider does the
// work, unseen, and the handle is drawn over it, so that it can glide from one stop to the next.
import { useId, type CSSProperties, type ReactNode } from 'react'
import './slider.css'

export interface SliderProps {
  label: string
  /** The number as it is read. */
  says: string
  min: number
  max: number
  step: number
  value: number
  disabled: boolean
  using?: boolean
  onChange(value: number): void
  /** True when the learner takes hold of it, false when they leave it. */
  onUse?(using: boolean): void
  /** What stands at its two ends: buttons for one step. */
  before?: ReactNode
  after?: ReactNode
}

/** With no more stops than this each is seen, and the handle goes from one to the next. */
export const SEEN = 13

export function Slider({ label, says, min, max, step, value, disabled, using, onChange, onUse, before, after }: SliderProps) {
  const id = useId()
  const stops = Math.round((max - min) / step) + 1
  return (
    <div className="sx-slider" data-using={using || undefined} data-stops={stops <= SEEN ? '' : undefined} data-disabled={disabled || undefined} style={{ '--at': (value - min) / (max - min) } as CSSProperties}>
      <label className="sx-slider-name" htmlFor={id}>{label}</label>
      <output className="sx-slider-value" htmlFor={id}>{says}</output>
      <span className="sx-slider-row">
        {before}
        <span className="sx-slider-track">
          <input
            id={id}
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            disabled={disabled}
            aria-valuetext={says}
            onChange={event => onChange(Number(event.target.value))}
            onFocus={() => onUse?.(true)}
            onPointerDown={() => onUse?.(true)}
            onBlur={() => onUse?.(false)}
          />
          <span className="sx-slider-line" aria-hidden="true"><i /></span>
          {stops <= SEEN ? <span className="sx-slider-stops" aria-hidden="true">{Array.from({ length: stops }, (_, i) => <i key={i} data-in={min + i * step <= value ? '' : undefined} />)}</span> : null}
          <span className="sx-slider-hand" aria-hidden="true"><i /></span>
        </span>
        {after}
      </span>
    </div>
  )
}
