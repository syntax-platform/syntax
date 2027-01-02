// What stands beside the lesson's own button: Back at its left, and in a long text the place at its right.
import { ArrowLeft } from 'lucide-react'
import type { PageTurn } from '../../../course/pageTypes'
import './passage.css'

export interface BackKeyProps {
  /** `quietly`: pressed with a key, which leaves the keyboard on Back, to go back further. */
  onBack(quietly: boolean): void
  /** It stands against the button, and not at the edge of a text. */
  near?: boolean
}

export function BackKey({ onBack, near }: BackKeyProps) {
  return (
    <button type="button" className="sx-key-tool sx-turn-back" data-near={near || undefined} aria-label="Back" data-testid="lesson-back" onClick={event => onBack(event.detail === 0)}>
      <span><ArrowLeft strokeWidth={2.4} aria-hidden="true" /><b>Back</b></span>
    </button>
  )
}

/** Back turns the text's own pages first, and then goes to the page before it. */
export const backFrom = (turn: PageTurn | null, earlier?: (() => void) | null): BackKeyProps['onBack'] | null =>
  (turn && turn.place !== null && turn.back) || earlier || null

/** `bare`: the way back stands elsewhere. */
export function TurnFoot({ turn, earlier, bare }: { turn: PageTurn | null; earlier?: (() => void) | null; bare?: boolean }) {
  const placed = !!turn && turn.place !== null
  const back = bare ? null : backFrom(turn, earlier)
  return (
    <>
      {back ? <BackKey onBack={back} near={!placed} /> : null}
      {placed ? <p className="sx-turn-place" role="status" data-testid="passage-count"><span className="sx-sr-only">Page </span>{turn.place}</p> : null}
    </>
  )
}
