import type { HTMLAttributes, ReactNode } from 'react'
import { Part } from '../../slots/Part'
import './countMark.css'

export interface CountMarkProps extends HTMLAttributes<HTMLSpanElement> {
  /** Preferred numeric count value shown inside the mark (C37). */
  value?: number
  /** Accessible full label paired with a numeric value, e.g. "37 courses". */
  label?: string
  /** Optional fallback content when passing a short string or number directly. */
  children?: ReactNode
}

export function CountMark({
  value,
  label,
  className,
  children,
  'aria-label': ariaLabel,
  ...rest
}: CountMarkProps) {
  const display = value !== undefined ? value : children
  const modelValue =
    value !== undefined
      ? value
      : typeof children === 'string' || typeof children === 'number'
        ? children
        : ''
  const resolvedAriaLabel = ariaLabel ?? label

  return (
    <Part id="ui.count-mark@1" model={{ value: modelValue }} asSpan={true}>
      <span
        className={className ? `sx-count-mark ${className}` : 'sx-count-mark'}
        aria-label={resolvedAriaLabel}
        {...rest}
      >
        <svg className="sx-count-mark-outline" aria-hidden="true" focusable="false">
          <rect className="sx-count-mark-outline-rect" vectorEffect="non-scaling-stroke" />
        </svg>
        {display}
      </span>
    </Part>
  )
}
