import { Check } from 'lucide-react'

/**
 * The round box over a course's picture. Under a mouse it is there before anything is being selected, and pressing it
 * starts. A keyboard starts with Select in the tools, and then the row itself is what chooses.
 */
export function SelectMark({ picked, onToggle, testId }: { picked: boolean; onToggle: (through: boolean) => void; testId: string }) {
  return (
    <button type="button" className="sx-select-mark" tabIndex={-1} aria-hidden="true" data-picked={picked || undefined} data-testid={testId} onClick={event => onToggle(event.shiftKey)}>
      <span><Check strokeWidth={3.4} /></span>
    </button>
  )
}
