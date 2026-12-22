import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'

/** A name you press to change. Leaving the box or Enter saves it; Escape keeps the old one. */
export function NameControl({
  value,
  label,
  className,
  inputClass,
  testId,
  onSave,
  onRefuse,
  suppress,
  onPointerDown,
  onKeyDown,
}: {
  value: string
  label: string
  className: string
  inputClass: string
  testId: string
  onSave: (next: string) => void
  onRefuse?: () => void
  suppress?: { current: boolean }
  onPointerDown?: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onKeyDown?: (event: ReactKeyboardEvent<HTMLButtonElement>) => void
}) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(value)
  const cancel = useRef(false)
  useEffect(() => setText(value), [value])
  if (!editing) {
    return (
      <button
        type="button"
        className={className}
        data-testid={testId}
        aria-label={label}
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
        onClick={() => {
          if (suppress?.current) {
            suppress.current = false
            return
          }
          setEditing(true)
        }}
      >
        {value}
      </button>
    )
  }
  return (
    <input
      className={inputClass}
      data-testid={`${testId}-input`}
      aria-label={label}
      value={text}
      maxLength={80}
      autoFocus
      onChange={event => setText(event.target.value)}
      onBlur={() => {
        setEditing(false)
        if (cancel.current) {
          cancel.current = false
          setText(value)
          return
        }
        const next = text.trim()
        if (!next) {
          setText(value)
          onRefuse?.()
          return
        }
        if (next !== value) onSave(next)
      }}
      onKeyDown={event => {
        if (event.key === 'Enter') event.currentTarget.blur()
        if (event.key === 'Escape') {
          event.stopPropagation()
          cancel.current = true
          setText(value)
          setEditing(false)
        }
      }}
    />
  )
}
