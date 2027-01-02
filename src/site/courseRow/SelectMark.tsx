import { Check } from 'lucide-react'

/**
 * The round box over a course's picture. In Create it is there under a mouse before anything is being selected, and pressing
 * it starts; the Library has it only while courses are being removed. For a keyboard the row itself is what chooses.
 */
export function SelectMark({ picked, onToggle, testId }: { picked: boolean; onToggle: (through: boolean) => void; testId: string }) {
  return (
    <button type="button" className="sx-select-mark" tabIndex={-1} aria-hidden="true" data-picked={picked || undefined} data-testid={testId} onClick={event => onToggle(event.shiftKey)}>
      <span><Check strokeWidth={3.4} /></span>
    </button>
  )
}
