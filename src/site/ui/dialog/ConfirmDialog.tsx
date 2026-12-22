import { useId, useRef } from 'react'
import { Button } from '../action'
import { Sheet } from '../sheet'
import './dialog.css'

export interface ConfirmDialogProps {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  confirmTone?: 'default' | 'danger'
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
  testId?: string
}

/** A question to answer before anything else. It stands on top of whatever is open. */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  confirmTone = 'default',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  testId = 'settings-confirm-dialog',
}: ConfirmDialogProps) {
  const descId = useId()
  const cancelBtnRef = useRef<HTMLButtonElement>(null)

  return (
    <Sheet
      question
      open={open}
      title={title}
      onClose={onCancel}
      initialFocusRef={cancelBtnRef}
      describedById={descId}
      testId={testId}
    >
      <p id={descId} className="sx-dialog-body">
        {body}
      </p>
      <div className="sx-dialog-actions">
        <Button
          ref={cancelBtnRef}
          variant="quiet"
          data-testid={`${testId}-cancel`}
          onClick={onCancel}
        >
          {cancelLabel}
        </Button>
        <Button
          variant={confirmTone === 'danger' ? 'danger-outline' : 'outline'}
          data-testid={`${testId}-confirm`}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
    </Sheet>
  )
}
