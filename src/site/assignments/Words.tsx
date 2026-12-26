import { useImperativeHandle, useLayoutEffect, useRef, type KeyboardEvent, type Ref } from 'react'

const GROWS = typeof CSS !== 'undefined' && CSS.supports?.('field-sizing', 'content')

export interface WordsHandle { focus(): void }

/** A line of a person's own words, as tall as they are. */
export function Words({ value, label, placeholder, oneLine, className, handle, testId, onChange, onFocus, onKeyDown }: {
  value: string
  label: string
  placeholder: string
  /** Enter is not a new line in it. */
  oneLine?: boolean
  className?: string
  handle?: Ref<WordsHandle>
  testId?: string
  onChange: (value: string) => void
  onFocus?: () => void
  onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void
}) {
  const el = useRef<HTMLTextAreaElement>(null)
  useImperativeHandle(handle, () => ({ focus: () => el.current?.focus() }))
  useLayoutEffect(() => {
    const box = el.current
    if (GROWS || !box) return
    box.style.height = 'auto'
    if (box.scrollHeight) box.style.height = `${box.scrollHeight}px`
  }, [value])
  return (
    <textarea ref={el} rows={1} className={`sx-asg-words${className ? ` ${className}` : ''}`} data-testid={testId} aria-label={label} placeholder={placeholder} value={value}
      onChange={event => onChange(oneLine ? event.target.value.replace(/\n+/g, ' ') : event.target.value)} onFocus={onFocus} onKeyDown={onKeyDown} />
  )
}
