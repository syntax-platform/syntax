import { useId, useLayoutEffect, useRef, type ReactNode, type Ref } from 'react'
import './textBox.css'

const GROWS = typeof CSS !== 'undefined' && CSS.supports?.('field-sizing', 'content')

interface TextBoxProps {
  label: string
  value: string
  onChange: (value: string) => void
  /** Command or Ctrl and Enter. */
  onSubmit?: () => void
  placeholder?: string
  /** What the person should know as they write, under the box. */
  hint?: string
  /** The most letters it takes. How many are left shows only near the end. */
  limit?: number
  /** Its button, at the foot of the box. */
  action?: ReactNode
  boxRef?: Ref<HTMLTextAreaElement>
}

/** A roomy box for a person's own words. It grows with them, then scrolls. */
export function TextBox({ label, value, onChange, onSubmit, placeholder, hint, limit, action, boxRef }: TextBoxProps) {
  const id = useId()
  const own = useRef<HTMLTextAreaElement | null>(null)
  const left = limit === undefined ? Infinity : limit - value.length

  // Browsers that cannot size a box to its words are helped.
  useLayoutEffect(() => {
    const box = own.current
    if (GROWS || !box) return
    box.style.height = 'auto'
    box.style.height = `${box.scrollHeight}px`
  }, [value])

  return (
    <div className="sx-text-box">
      <label className="sx-text-box-label" htmlFor={id}>{label}</label>
      <div className="sx-text-box-field" onClick={event => { if (event.target === event.currentTarget) own.current?.focus() }}>
        <textarea
          ref={node => {
            own.current = node
            if (typeof boxRef === 'function') boxRef(node)
            else if (boxRef) boxRef.current = node
          }}
          id={id}
          rows={3}
          value={value}
          maxLength={limit}
          placeholder={placeholder}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={event => onChange(event.target.value)}
          onKeyDown={event => {
            if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey) || event.nativeEvent.isComposing) return
            event.preventDefault()
            onSubmit?.()
          }}
        />
        <div className="sx-text-box-foot">
          <span className="sx-text-box-note" role="status">{left <= 100 ? `${left} left` : ''}</span>
          {action}
        </div>
      </div>
      {hint && <p className="sx-text-box-hint" id={`${id}-hint`}>{hint}</p>}
    </div>
  )
}
