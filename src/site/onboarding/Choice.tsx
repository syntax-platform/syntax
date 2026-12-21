import type { ReactNode } from 'react'
import { Check } from 'lucide-react'

/**
 * One answer to choose. A real radio or checkbox inside a label, so the keyboard, screen readers
 * and a tap anywhere on it all work as people expect. Choosing only selects: the screen's key
 * goes on, so a slip of the finger is never a decision.
 */
export function Choice({
  kind = 'radio',
  name,
  checked,
  onChange,
  label,
  detail,
  tag,
  media,
  testId,
}: {
  kind?: 'radio' | 'checkbox'
  name: string
  checked: boolean
  onChange: () => void
  label: string
  detail?: string
  /** A word or two set beside the label: Recommended, Official. */
  tag?: string
  media?: ReactNode
  testId: string
}) {
  return (
    <label className="sx-choice" data-testid={testId}>
      <input type={kind} name={name} className="sx-choice-input" checked={checked} onChange={onChange} />
      {media && <span className="sx-choice-media">{media}</span>}
      <span className="sx-choice-text">
        <span className="sx-choice-label">
          {label}
          {tag && <span className="sx-choice-tag">{tag}</span>}
        </span>
        {detail && <span className="sx-choice-detail">{detail}</span>}
      </span>
      <span className={`sx-choice-mark${kind === 'checkbox' ? ' is-box' : ''}`} aria-hidden="true">
        <Check size={14} strokeWidth={3} />
      </span>
    </label>
  )
}

/** The answers of one question. Rows by default; tiles side by side for two or four short ones. */
export function Choices({
  label,
  look = 'rows',
  multiple = false,
  children,
}: {
  label: string
  look?: 'rows' | 'tiles'
  multiple?: boolean
  children: ReactNode
}) {
  return (
    <div className="sx-choices" data-look={look} role={multiple ? 'group' : 'radiogroup'} aria-label={label}>
      {children}
    </div>
  )
}
