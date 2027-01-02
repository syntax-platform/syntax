// Draws the robot on its own small canvas, only while it moves and somebody looks.
import { filmOf } from '../parts/stage3d/rest'
import { drawRobot, MIDDLE } from './draw'
import { FINGER, FLAT, moverOf, type Aim, type Mover, type Pose } from './moves'

/** How many units the canvas is high, and how far its soles are from its lower edge. */
export const SEEN = 150, GROUND = 9

/** `before` runs just before each picture, and says whether there must be another one. `came` is how it moves already, when it
 *  comes here from somewhere else (flight.ts): there is only ever one of it. */
export function standRobot(on: HTMLCanvasElement, hidden: boolean, before: (dt: number) => boolean, came?: Mover) {
  const ink = on.getContext('2d')
  const moves = came ?? moverOf({ hidden })
  let lent = false, follows = false
  let [wide, high, wakes] = [0, 0, 0]
  let pose: Pose | null = null
  const draws = () => {
    // A phone that is short of memory gives no canvas.
    if (!ink || !pose) return
    ink.setTransform(1, 0, 0, 1, 0, 0)
    ink.clearRect(0, 0, on.width, on.height)
    const scale = on.height / SEEN
    ink.setTransform(scale, 0, 0, scale, on.width / 2, on.height - GROUND * scale)
    drawRobot(ink, pose)
  }
  const film = filmOf((_, dt) => {
    if (lent) return false
    const goesOn = before(dt)
    if (follows) { pose = moves.pose; draws(); return goesOn }
    const next = moves.step(dt)
    pose = next.pose
    draws()
    window.clearTimeout(wakes)
    if (!next.more && !goesOn && next.wakes < 90) wakes = window.setTimeout(film.wake, next.wakes * 1000)
    return next.more || goesOn
  }, () => {})
  return {
    moves, wake: film.wake,
    /** While it is somewhere else its place here is empty. It is drawn here at once when it comes back. */
    lends(next: boolean) {
      lent = next
      if (!next) { pose = moves.step(0).pose; draws(); film.wake() }
      else if (ink) { ink.setTransform(1, 0, 0, 1, 0, 0); ink.clearRect(0, 0, on.width, on.height) }
    },
    /** It moves somewhere else now, and is shown here too for as long as `before` goes on. */
    follows() { follows = true },
    size(width: number, height: number) {
      const sharp = Math.min(3, window.devicePixelRatio || 1)
      if (wide === width * sharp && high === height * sharp) return
      ;[wide, high] = [width * sharp, height * sharp]
      Object.assign(on, { width: Math.round(wide), height: Math.round(high) })
      film.wake()
    },
    /** Where a place on the screen is, as seen from its face. */
    aimAt(x: number, y: number, box: DOMRect): Aim {
      const unit = box.height / SEEN
      return { x: (x - box.left - box.width / 2) / unit / 100, y: (y - (box.bottom - (GROUND + MIDDLE) * unit)) / unit / 100 }
    },
    /** The same place for its hand. */
    reachTo(x: number, y: number, finger: boolean, box: DOMRect) {
      const unit = box.height / SEEN
      return { x: (x - box.left - box.width / 2) / unit, y: (y - (box.bottom - (GROUND + MIDDLE) * unit)) / unit, finger }
    },
    /** How high the middle of its body is over the lower edge of its canvas. */
    middle: (box: DOMRect) => (GROUND + MIDDLE) * box.height / SEEN,
    /** The end of its finger on the screen. */
    finger(box: DOMRect): { x: number; y: number } {
      const unit = box.height / SEEN, side = pose && pose.left.points > pose.right.points ? -1 : 1, hand = pose && (side < 0 ? pose.left : pose.right)
      const [x, y] = hand ? [(Math.cos(hand.angle) * hand.far + Math.cos(hand.turned) * FINGER) * side, Math.sin(hand.angle) * hand.far * FLAT + Math.sin(hand.turned) * FINGER] : [60, 0]
      return { x: box.left + box.width / 2 + x * unit, y: box.bottom - (GROUND + MIDDLE - y) * unit }
    },
    end() { window.clearTimeout(wakes); film.end() },
  }
}
export type Standing = ReturnType<typeof standRobot>
