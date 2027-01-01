import { useId, useRef } from 'react'
import { Button } from '../action'
import { Sheet } from '../sheet'
import './dialog.css'

export interface ConfirmDialogProps {
  open: boolean
  title: string
  /** A few words beside the title, quieter than it. */
  note?: string
  body: string
  confirmLabel: string
  confirmTone?: 'default' | 'danger'
  cancelLabel?: string
  /** A box to tick under the question, such as one that stops it from being asked again. */
  tick?: { label: string; on: boolean; onChange: (on: boolean) => void }
  onConfirm: () => void
  onCancel: () => void
  testId?: string
}

/** A question to answer before anything else. It stands on top of whatever is open. */
export function ConfirmDialog({
  open,
  title,
  note,
  body,
  confirmLabel,
  confirmTone = 'default',
  cancelLabel = 'Cancel',
  tick,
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
      note={note}
      onClose={onCancel}
      initialFocusRef={cancelBtnRef}
      describedById={descId}
      testId={testId}
    >
      <p id={descId} className="sx-dialog-body">
        {body}
      </p>
      {tick ? (
        <label className="sx-dialog-tick">
          <input type="checkbox" checked={tick.on} data-testid={`${testId}-tick`} onChange={event => tick.onChange(event.target.checked)} />
          {tick.label}
        </label>
      ) : null}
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
