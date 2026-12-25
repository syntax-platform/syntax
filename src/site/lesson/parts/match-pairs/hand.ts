// The piece in the hand. It is moved straight on the page once a frame, never through React, so it keeps up with the
// finger. Near a partner it is drawn in and holds there until the finger is clearly away, as a magnet does.
import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'

export interface Point { x: number; y: number }

/** How far it leans, in degrees, as it is swung about. */
const LEAN = 5

interface Held { piece: HTMLElement; at: Point; seat: Point; pull: number; to: number; lean: number; last: number }

export function useHeldPiece() {
  const held = useRef<Held | null>(null)
  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const draw = () => {
    frame.current = 0
    const hand = held.current
    if (!hand) return
    const still = prefersReducedMotion()
    const gap = hand.to - hand.pull
    hand.pull = still || Math.abs(gap) < 0.004 ? hand.to : hand.pull + gap * 0.3
    const swing = still ? 0 : Math.max(-LEAN, Math.min(LEAN, (hand.at.x - hand.last) * 0.5)) * (1 - hand.to)
    hand.last = hand.at.x
    hand.lean += (swing - hand.lean) * 0.2
    if (Math.abs(hand.lean) < 0.02 && !swing) hand.lean = 0
    const x = hand.at.x + (hand.seat.x - hand.at.x) * hand.pull
    const y = hand.at.y + (hand.seat.y - hand.at.y) * hand.pull
    hand.piece.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${hand.lean}deg)`
    if (hand.pull !== hand.to || hand.lean) frame.current = requestAnimationFrame(draw)
  }

  return {
    lift(piece: HTMLElement) {
      const from = { x: 0, y: 0 }
      held.current = { piece, at: from, seat: from, pull: 0, to: 0, lean: 0, last: 0 }
    },
    /** `by` is how far it has been carried. `seat` is how far it would be, beside the partner it is near. */
    move(by: Point, seat: Point | null) {
      const hand = held.current
      if (!hand) return
      hand.at = by
      if (seat) hand.seat = seat
      hand.to = seat ? 1 : 0
      if (!frame.current) draw()
    },
    /** It stays where it was let go: what happens next slides it home from there. */
    drop() {
      cancelAnimationFrame(frame.current)
      frame.current = 0
      held.current = null
    },
  }
}
