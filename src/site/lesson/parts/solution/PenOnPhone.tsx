// A phone has little room to write by hand, so turning to the pen there is asked about first.
import { ConfirmDialog } from '../../../ui/dialog'

export function PenOnPhone({ open, onAnswer }: { open: boolean; onAnswer: (yes: boolean) => void }) {
  return (
    <ConfirmDialog open={open} title="Are You Sure?" note="(Not Recommended)" body="This experience on mobile is not recommended. Discretion is advised."
      confirmLabel="Use Pen" cancelLabel="Keep Typing" onConfirm={() => onAnswer(true)} onCancel={() => onAnswer(false)} testId="pen-on-phone" />
  )
}
