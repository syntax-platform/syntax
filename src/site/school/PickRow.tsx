import type { ReactNode } from 'react'
import { Check } from 'lucide-react'

/** A `Row` that is ticked instead of opened: one of many ('checkbox') or the only one ('radio'). */
export function PickRow({ kind, icon, title, meta, checked, disabled, testId, onPick }: {
  kind: 'checkbox' | 'radio'
  icon?: ReactNode
  title: string
  meta?: string
  checked: boolean
  disabled?: boolean
  testId?: string
  onPick: () => void
}) {
  return (
    <li className="sx-row sx-pick-row" data-pressable={disabled ? undefined : 'true'}>
      {icon && <span className="sx-row-icon">{icon}</span>}
      <button type="button" className="sx-row-words" role={kind} aria-checked={checked} disabled={disabled} data-testid={testId} onClick={onPick}>
        <span className="sx-row-title">{title}</span>
        {meta && <span className="sx-row-meta">{meta}</span>}
      </button>
      <span className="sx-pick-mark" data-kind={kind} data-on={checked || undefined} aria-hidden="true">
        {checked && <Check size={14} strokeWidth={3} />}
      </span>
    </li>
  )
}
