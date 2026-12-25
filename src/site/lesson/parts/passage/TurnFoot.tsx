// What stands beside the lesson's own button while a long text is read: Back at its left, and the place at its right.
import { ArrowLeft } from 'lucide-react'
import type { PageTurn } from '../../../course/pageTypes'
import './passage.css'

export function TurnFoot({ turn }: { turn: PageTurn | null }) {
  if (!turn || turn.place === null) return null
  const { back, place } = turn
  return (
    <>
      {back ? (
        // A press of a key leaves the keyboard on Back, to go back further.
        <button type="button" className="sx-key-tool sx-turn-back" aria-label="Back" data-testid="passage-back" onClick={event => back(event.detail === 0)}>
          <span><ArrowLeft strokeWidth={2.4} aria-hidden="true" /><b>Back</b></span>
        </button>
      ) : null}
      <p className="sx-turn-place" role="status" data-testid="passage-count"><span className="sx-sr-only">Page </span>{place}</p>
    </>
  )
}
