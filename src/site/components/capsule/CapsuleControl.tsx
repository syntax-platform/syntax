import { useRef } from 'react'
import { CapsuleArrows, useCapsuleOverflow } from './CapsuleArrows'
import { useSlidingPill } from './useSlidingPill'
import './capsule.css'

export interface CapsuleChoice<T extends string> {
  value: T
  label: string
  ariaLabel?: string
  /** A small quiet number after the word: how many it leaves. */
  count?: number
}

export type CapsuleSize = 'small' | 'regular' | 'large'

export interface CapsuleControlProps<T extends string> {
  choices: readonly CapsuleChoice<T>[]
  /** Null while none of them is where you are. */
  value: T | null
  onChange: (next: T) => void
  ariaLabel: string
  /** small inside cards, regular for the frame's tabs, large for a screen's own row of choices. */
  size?: CapsuleSize
  className?: string
  disabled?: boolean
  testId?: string
}

/**
 * A segmented control: the outlined capsule with the raised pill under the
 * chosen word. When the words do not fit it scrolls sideways, keeps the chosen
 * word in view, and shows a glass arrow at each end that has more.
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
  const overflow = useCapsuleOverflow(scrollerRef, trackRef, value)
  return (
    <div
      className={`sx-capsule${className ? ` ${className}` : ''}`}
      role="group"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      data-overflow="true"
      data-left={overflow.hasLeft ? 'true' : undefined}
      data-right={overflow.hasRight ? 'true' : undefined}
      data-size={size === 'regular' ? undefined : size}
      data-ready={pill.ready ? 'true' : undefined}
      data-disabled={disabled ? 'true' : undefined}
      data-testid={testId}
    >
      <div ref={scrollerRef} className="sx-capsule-scroll">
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
                onFocus={event => overflow.reveal(event.currentTarget)}
                onClick={() => {
                  if (disabled || active) return
                  onChange(choice.value)
                }}
              >
                {choice.label}
                {choice.count !== undefined && <span className="sx-capsule-count">{choice.count}</span>}
              </button>
            )
          })}
        </div>
      </div>
      <CapsuleArrows overflow={overflow} testIdPrefix={testId} />
    </div>
  )
}
