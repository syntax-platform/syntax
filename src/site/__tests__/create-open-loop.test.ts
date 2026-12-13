import { describe, expect, it } from 'vitest'
import { OpenLoop, poseAt, type LoopPose } from '../create/openLoop'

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

  /**
   * Plays the loop frame by frame (16ms, one leg 1000ms). `pointer` says, for a time in milliseconds, whether the
   * pointer is on the button. Returns each time it reached fully on and came to rest, and when it stopped for good.
   */
  function play(pointer: (time: number) => boolean) {
    const loop = new OpenLoop()
    const turns: string[] = []
    let before = 0
    for (let time = 0; time < 10_000; time += 16) {
      loop.want(pointer(time), time)
      const moving = loop.step(time, 1000)
      if (before < 1 && loop.s >= 1) turns.push('on')
      if (before > 0 && loop.s === 0) turns.push('rest')
      before = loop.s
      if (!moving && !pointer(time)) return { turns, end: time }
    }
    return { turns, end: Infinity }
  }

  it("on and off ten times in the first half of going: one way there, one way back, then rest (the owner's case)", () => {
    const { turns, end } = play(time => time < 500 && Math.floor(time / 25) % 2 === 0)
    expect(turns).toEqual(['on', 'rest'])
    // The way there and the way back, and no more: under one full loop of two legs, counted from the first touch.
    expect(end).toBeLessThan(2000 + 32)
  })

  it('a pointer passing over it on the way back adds nothing', () => {
    const { turns } = play(time => time < 300 || (time >= 1300 && time < 1400))
    expect(turns).toEqual(['on', 'rest'])
  })

  it('a pointer that comes back on the way back and stays makes it go again once the way back is done', () => {
    const { turns } = play(time => time < 300 || (time >= 1300 && time < 3500))
    expect(turns.slice(0, 3)).toEqual(['on', 'rest', 'on'])
  })

  it('a pointer resting on it keeps it on, and leaving brings it back to rest', () => {
    const { turns, end } = play(time => time < 1500)
    expect(turns).toEqual(['on', 'rest'])
    expect(end).toBeLessThan(1500 + 1000 + 32)
  })
})
