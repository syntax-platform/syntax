import { describe, expect, it } from 'vitest'
import { nextStop, poseAt, type LoopPose } from '../create/openLoop'

/**
 * The largest change anyone could see in any part between two poses: its opacity, or how far it moved while it showed.
 * A letter that has faded out may be put somewhere else before it comes back, as nobody sees it move.
 */
function change(a: LoopPose, b: LoopPose) {
  const parts = (pose: LoopPose) => [...pose.letters, ...pose.ais]
  const before = parts(a)
  return Math.max(
    ...parts(b).map((part, index) =>
      Math.max(
        Math.abs(part.opacity - before[index].opacity),
        Math.hypot(part.x - before[index].x, part.y - before[index].y) * Math.min(part.opacity, before[index].opacity),
      ),
    ),
  )
}

describe('the Create button moves as one loop', () => {
  it.each([false, true])('never jumps, even where one leg meets the next (reduced motion: %s)', still => {
    const step = 1 / 2000
    let widest = 0
    for (let s = step; s < 2; s += step) widest = Math.max(widest, change(poseAt(s - step, still), poseAt(s, still)))
    widest = Math.max(widest, change(poseAt(2 - step, still), poseAt(0, still)))
    // Over one two-thousandth of the loop, nothing moves more than half a pixel or a twentieth of its opacity.
    expect(widest).toBeLessThan(0.5)
  })

  it('is at rest at 0, fully on at 1, and the same at 2 as at 0', () => {
    const rest = poseAt(0, false)
    expect(rest.letters.every(part => part.opacity === 1 && part.x === 0 && part.y === 0)).toBe(true)
    expect(rest.ais.every(part => part.opacity === 0)).toBe(true)
    const on = poseAt(1, false)
    expect(on.letters.every(part => part.opacity === 0)).toBe(true)
    expect(on.ais.every(part => part.opacity === 1 && part.x === 0 && part.scale === 1)).toBe(true)
    expect(change(poseAt(2 - 1e-9, false), rest)).toBeLessThan(1e-6)
  })

  it('only ever heads forward, to the next place it is fully on or fully off', () => {
    for (const s of [0, 0.1, 0.5, 0.9, 1, 1.1, 1.5, 1.9]) {
      expect(nextStop(s, true)).toBeGreaterThanOrEqual(s)
      expect(nextStop(s, false)).toBeGreaterThanOrEqual(s)
      expect(nextStop(s, true) % 2).toBe(1)
      expect(nextStop(s, false) % 2).toBe(0)
    }
  })
})
