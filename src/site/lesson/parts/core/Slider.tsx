// One number the learner slides: the graph's sliders and every other page's are this.
import type { CSSProperties } from 'react'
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
}

export function Slider({ label, says, min, max, step, value, disabled, using, onChange, onUse }: SliderProps) {
  return (
    <label className="sx-slider" data-using={using || undefined}>
      <span className="sx-slider-name">{label}</span>
      <output className="sx-slider-value">{says}</output>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={says}
        style={{ '--at': (value - min) / (max - min) } as CSSProperties}
        onChange={event => onChange(Number(event.target.value))}
        onFocus={() => onUse?.(true)}
        onPointerDown={() => onUse?.(true)}
        onBlur={() => onUse?.(false)}
      />
    </label>
  )
}
