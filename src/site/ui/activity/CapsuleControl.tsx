import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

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
  className?: string
  disabled?: boolean
  testId?: string
}

/**
 * Outlined capsule segmented control with a raised sliding pill (Slice 1 rules).
 * Moves smoothly in 220ms and moves instantly under prefers-reduced-motion.
 */
export function CapsuleControl<T extends string>({
  choices,
  value,
  onChange,
  ariaLabel,
  className,
  disabled = false,
  testId,
}: CapsuleControlProps<T>) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const buttonRefs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const [ready, setReady] = useState(false)
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number }>({
    left: 0,
    width: 0,
  })

  const measureActive = useCallback(
    (reveal: boolean) => {
      const btn = buttonRefs.current.get(value)
      if (!btn) return
      const nextLeft = btn.offsetLeft
      const nextWidth = btn.offsetWidth
      setPillStyle(prev =>
        prev.left === nextLeft && prev.width === nextWidth
          ? prev
          : { left: nextLeft, width: nextWidth },
      )

      const scroller = scrollerRef.current
      if (reveal && scroller) {
        if (nextLeft < scroller.scrollLeft) {
          scroller.scrollLeft = nextLeft
        } else if (nextLeft + nextWidth > scroller.scrollLeft + scroller.clientWidth) {
          scroller.scrollLeft = nextLeft + nextWidth - scroller.clientWidth + 6
        }
      }
    },
    [value],
  )

  useLayoutEffect(() => {
    measureActive(true)
  }, [measureActive, choices])

  useEffect(() => {
    const raf = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => measureActive(false))
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [measureActive])

  return (
    <div
      ref={scrollerRef}
      className={`sx-activity-choices${className ? ` ${className}` : ''}`}
      role="group"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      data-disabled={disabled ? 'true' : undefined}
      data-testid={testId}
    >
      <div
        ref={trackRef}
        className="sx-activity-choice-track"
        data-ready={ready ? 'true' : undefined}
      >
        <span
          className="sx-activity-choice-pill"
          aria-hidden="true"
          style={{
            transform: `translateX(${pillStyle.left}px)`,
            inlineSize: `${pillStyle.width}px`,
          }}
        />
        {choices.map(choice => {
          const active = choice.value === value
          return (
            <button
              key={choice.value}
              ref={el => {
                if (el) buttonRefs.current.set(choice.value, el)
                else buttonRefs.current.delete(choice.value)
              }}
              type="button"
              className="sx-activity-choice"
              aria-pressed={active}
              aria-label={choice.ariaLabel}
              disabled={disabled}
              data-choice={choice.value}
              onClick={() => {
                if (disabled || choice.value === value) return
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
