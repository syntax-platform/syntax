import type { ReactNode } from 'react'
import { Sheet } from '../../ui/sheet'
import { usePhone } from '../../ui/useMedia'

/** The small panel a page card opens: under its button on a desk, the shared swipe-down sheet on a phone. */
export function FlowPanel({
  role,
  label,
  onClose,
  testId,
  children,
}: {
  role: 'dialog' | 'menu'
  label: string
  onClose: () => void
  testId: string
  children: ReactNode
}) {
  const isPhone = usePhone()
  if (isPhone) {
    return (
      <Sheet open onClose={onClose} title={label}>
        <div className="sx-flow-pop" data-in-sheet="true" role={role === 'menu' ? 'menu' : undefined} aria-label={label} data-testid={testId}>
          {children}
        </div>
      </Sheet>
    )
  }
  return (
    <div className="sx-flow-pop" role={role} aria-label={label} data-flow-panel="true" data-testid={testId}>
      {children}
    </div>
  )
}
