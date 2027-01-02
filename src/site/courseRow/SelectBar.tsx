import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useMedia } from '../ui/useMedia'
import type { Selecting } from './useSelecting'
import './selectBar.css'

export const countOf = (n: number): string => `${n} ${n === 1 ? 'Course' : 'Courses'}`

/**
 * While courses are being selected: how many, all of them, and what to do with them. Beside a list it is one bar at the
 * foot. In a hand it takes the place of the two bars that are always there, so the list keeps the whole screen between.
 */
export function SelectBar({ selecting, total, title = 'Select Courses', children }: { selecting: Selecting; total: number; /** What it is for, until one is chosen. */ title?: string; children: ReactNode }) {
  const { on, chosen, toggleAll, stop } = selecting
  const hand = useMedia('(max-width: 899px)')
  if (!on) return null
  const bar = (
    <div className={hand ? 'sx-select-hand' : 'sx-select-bar'} role="group" aria-label={title} data-testid="select-bar">
      <div className="sx-select-head">
        <button type="button" className="sx-select-close" aria-label="Cancel" data-testid="select-stop" onClick={stop}>
          <X size={hand ? 22 : 18} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <span className="sx-select-count" role="status">{chosen.length === 0 ? title : `${chosen.length} Selected`}</span>
        <button type="button" className="sx-select-do" data-testid="select-all" onClick={toggleAll}>{chosen.length === total ? 'None' : 'All'}</button>
      </div>
      <div className="sx-select-foot">{children}</div>
    </div>
  )
  return hand ? createPortal(bar, document.body) : bar
}

export function SelectAction({ icon, danger, disabled, testId, onPress, children }: { icon: ReactNode; danger?: boolean; disabled: boolean; testId: string; onPress: () => void; children: string }) {
  return (
    <button type="button" className="sx-select-do" data-danger={danger || undefined} data-strong="" disabled={disabled} data-testid={testId} onClick={onPress}>
      {icon}
      <span>{children}</span>
    </button>
  )
}
