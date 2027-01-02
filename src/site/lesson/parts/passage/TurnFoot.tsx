// The pages of a long text, in the row of the lesson's own button: Back at its left where no bar has it, and the place at its right.
import { ArrowLeft } from 'lucide-react'
import type { PageTurn } from '../../../course/pageTypes'
import './passage.css'

/** `quietly`: pressed with a key, which leaves the keyboard on Back, to go back further. */
type Back = (quietly: boolean) => void

/** Back turns the text's own pages first, and then goes to the page before it. */
export const backFrom = (turn: PageTurn | null, earlier?: (() => void) | null): Back | null =>
  (turn && turn.place !== null && turn.back) || earlier || null

/** `bare`: the way back stands elsewhere. */
export function TurnFoot({ turn, bare }: { turn: PageTurn | null; bare?: boolean }) {
  const back = bare ? null : backFrom(turn)
  return (
    <>
      {back ? (
        <button type="button" className="sx-key-tool sx-turn-back" aria-label="Back" data-testid="lesson-back" onClick={event => back(event.detail === 0)}>
          <span><ArrowLeft strokeWidth={2.4} aria-hidden="true" /><b>Back</b></span>
        </button>
      ) : null}
      {turn && turn.place !== null ? <p className="sx-turn-place" role="status" data-testid="passage-count"><span className="sx-sr-only">Page </span>{turn.place}</p> : null}
    </>
  )
}
