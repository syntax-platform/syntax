import { useLayoutEffect, useRef } from 'react'
import { useSlidingPill } from './useSlidingPill'
import './capsule.css'

export interface CapsuleChoice<T extends string> {
  value: T
  label: string
  ariaLabel?: string
}

export interface CapsuleControlProps<T extends string> {
  choices: readonly CapsuleChoice<T>[]
  value: T
  onChange: (next: T) => void
  ariaLabel: string
  size?: 'regular' | 'small'
  className?: string
  disabled?: boolean
  testId?: string
}

/**
 * A segmented control: the outlined capsule with the raised pill under the
 * chosen word. It scrolls sideways when the words do not fit and keeps the
 * chosen word in view.
 */
export function CapsuleControl<T extends string>({
  choices,
  value,
  onChange,
  ariaLabel,
  size = 'regular',
  className,
  disabled = false,
  testId,
}: CapsuleControlProps<T>) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const pill = useSlidingPill<T>(value, [scrollerRef, trackRef])
  const { itemFor } = pill

  // Keep the chosen word in view when it changes.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    const item = itemFor(value)
    if (!scroller || !item) return
    const left = item.offsetLeft
    const right = left + item.offsetWidth
    if (left < scroller.scrollLeft) {
      scroller.scrollLeft = left
    } else if (right > scroller.scrollLeft + scroller.clientWidth) {
      scroller.scrollLeft = right - scroller.clientWidth + 6
    }
  }, [value, itemFor])

  return (
    <div
      ref={scrollerRef}
      className={`sx-capsule${className ? ` ${className}` : ''}`}
      role="group"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      data-scroll="true"
      data-size={size === 'small' ? 'small' : undefined}
      data-ready={pill.ready ? 'true' : undefined}
      data-disabled={disabled ? 'true' : undefined}
      data-testid={testId}
    >
      <div ref={trackRef} className="sx-capsule-track">
        <span className="sx-capsule-pill" data-place="measured" aria-hidden="true" ref={pill.pillRef} style={pill.pillStyle} />
        {choices.map(choice => {
          const active = choice.value === value
          return (
            <button
              key={choice.value}
              ref={pill.register(choice.value)}
              type="button"
              className="sx-capsule-item"
              aria-pressed={active}
              aria-label={choice.ariaLabel}
              disabled={disabled}
              data-choice={choice.value}
              onClick={() => {
                if (disabled || active) return
                onChange(choice.value)
              }}
            >
              {choice.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
