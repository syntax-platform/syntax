/**
 * One ring in the hand. A drag moves the ring it took and no other (owner,
 * 2026-12-12: "a cool orbiting thing, but it does a little bit and it should
 * be per ring not all the rings"). A pull along the ring sends its planets
 * round; a pull across it does that more softly and leans the ring a little.
 * Let go, the planets coast and the lean eases back. Both have a limit that
 * no number of flicks can pass.
 */

/** Fastest a hand can send a ring round: a lap in four seconds, in radians a second. */
export const SPIN_TOP = (Math.PI * 2) / 4
/** Seconds for a coasting ring to lose about two thirds of its extra speed. */
export const SPIN_FRICTION_SEC = 0.7
/** Furthest a ring leans, in degrees: tipped further toward the viewer, and flattened (less, so it never closes to a line). */
export const LEAN_MAX = { tip: 8, flat: 4 } as const

/** How much of a pull across the ring goes into sending its planets round. */
const ACROSS = 0.4
/** Degrees of lean for a pull across the ring as long as its radius. */
const LEAN_PER_RADIUS = 14
/** Seconds for the ring to follow the hand, to follow its lean, and for a lean to let go. */
const FOLLOW_SEC = 0.06
const LEAN_SEC = 0.22
const LEAN_HOME_SEC = 0.35
/** The furthest the planets may still have to catch up, in radians, so a stopped hand stops the ring. */
const BEHIND_MAX = 0.12

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n))

export class RingSpin {
  /** Extra speed of the ring's planets, radians a second. */
  speed = 0
  /** Degrees added to the ring's own tilt. */
  lean = 0
  held = false
  private behind = 0
  private leanTo = 0

  grab(): void {
    this.held = true
    this.behind = 0
  }

  /** The hand moved by `along` and `down` the ring, both as shares of its radius. `near` is 1 on its near side, -1 on its far side. */
  pull(along: number, down: number, near: 1 | -1): void {
    // A pull across the ring speeds it up the way it already turns.
    const way = (this.speed || along) < 0 ? -1 : 1
    this.behind = clamp(this.behind + along + way * Math.abs(down) * ACROSS, -BEHIND_MAX, BEHIND_MAX)
    this.leanTo = clamp(this.leanTo + near * down * LEAN_PER_RADIUS, -LEAN_MAX.flat, LEAN_MAX.tip)
  }

  release(coast: boolean): void {
    this.held = false
    if (!coast) this.speed = 0
  }

  /** A push from the keyboard. */
  push(speed: number): void {
    this.speed = clamp(this.speed + speed, -SPIN_TOP, SPIN_TOP)
  }

  /** Time passes. Returns how far the planets moved along the ring, in radians. */
  step(dt: number): number {
    if (this.held) {
      const want = clamp(this.behind / FOLLOW_SEC, -SPIN_TOP, SPIN_TOP)
      this.speed += (want - this.speed) * (1 - Math.exp(-dt / FOLLOW_SEC))
    } else {
      this.speed *= Math.exp(-dt / SPIN_FRICTION_SEC)
      this.leanTo *= Math.exp(-dt / LEAN_HOME_SEC)
    }
    this.lean += (this.leanTo - this.lean) * (1 - Math.exp(-dt / LEAN_SEC))
    const moved = this.speed * dt
    if (this.held) this.behind = Math.abs(moved) > Math.abs(this.behind) ? 0 : this.behind - moved
    return moved
  }
}
