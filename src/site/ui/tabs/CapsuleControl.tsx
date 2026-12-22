import { useRef, type ReactNode } from 'react'
import { CapsuleArrows, useCapsuleOverflow } from './CapsuleArrows'
import { Tab, Tabs } from './Tabs'

export interface CapsuleChoice<T extends string> {
  value: T
  label: string
  ariaLabel?: string
  /** Stands before the word. */
  picture?: ReactNode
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
      data-disabled={disabled ? 'true' : undefined}
      data-testid={testId}
    >
      <div ref={scrollerRef} className="sx-capsule-scroll">
        <Tabs rowRef={trackRef} active={value} className="sx-capsule-track">
          {choices.map(choice => (
            <Tab
              key={choice.value}
              value={choice.value}
              className="sx-capsule-item"
              aria-label={choice.ariaLabel}
              disabled={disabled}
              data-choice={choice.value}
              onFocus={event => overflow.reveal(event.currentTarget)}
              onPick={() => {
                if (choice.value !== value) onChange(choice.value)
              }}
            >
              {choice.picture}
              <span className="sx-capsule-label" data-label={choice.label}>
                {choice.label}
              </span>
              {choice.count !== undefined && <span className="sx-capsule-count">{choice.count}</span>}
            </Tab>
          ))}
        </Tabs>
      </div>
      <CapsuleArrows overflow={overflow} testIdPrefix={testId} />
    </div>
  )
}
