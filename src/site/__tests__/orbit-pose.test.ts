import { describe, expect, it } from 'vitest'
import { LEAN_MAX, RingSpin, SPIN_TOP } from '../profile/orbitPose'

const FRAME = 1 / 60

function flick(spin: RingSpin, along: number, down: number, near: 1 | -1 = 1): void {
  spin.grab()
  for (let i = 0; i < 10; i += 1) {
    spin.pull(along, down, near)
    spin.step(FRAME)
  }
  spin.release(true)
}

function wait(spin: RingSpin, seconds: number): void {
  for (let t = 0; t < seconds; t += FRAME) spin.step(FRAME)
}

describe('a ring in the hand', () => {
  it('goes the way it is pulled, coasts on, and slows with no swing back', () => {
    for (const way of [1, -1]) {
      const spin = new RingSpin()
      flick(spin, way * 0.05, 0)
      let last = spin.speed * way
      expect(last).toBeGreaterThan(0.5)
      for (let i = 0; i < 240; i += 1) {
        spin.step(FRAME)
        expect(spin.speed * way).toBeLessThanOrEqual(last)
        expect(spin.speed * way).toBeGreaterThanOrEqual(0)
        last = spin.speed * way
      }
    }
  })

  it('gains speed and leans a little when pulled straight up or down', () => {
    for (const down of [0.05, -0.05]) {
      const spin = new RingSpin()
      flick(spin, 0, down)
      expect(spin.speed).toBeGreaterThan(0.2)
      expect(Math.sign(spin.lean)).toBe(Math.sign(down))
    }
  })

  it('never passes its limits however often it is flicked, and is calm again soon after', () => {
    const spin = new RingSpin()
    for (let i = 0; i < 40; i += 1) {
      flick(spin, 0.4, i % 3 ? 0.5 : -0.5, i % 2 ? 1 : -1)
      expect(Math.abs(spin.speed)).toBeLessThanOrEqual(SPIN_TOP + 1e-9)
      expect(spin.lean).toBeLessThanOrEqual(LEAN_MAX.tip)
      expect(spin.lean).toBeGreaterThanOrEqual(-LEAN_MAX.flat)
    }
    wait(spin, 2.5)
    expect(Math.abs(spin.speed)).toBeLessThan(0.05)
    expect(Math.abs(spin.lean)).toBeLessThan(0.1)
  })

  it('stops when the hand stops, and does not coast with reduced motion', () => {
    const spin = new RingSpin()
    flick(spin, 0.05, 0)
    spin.grab()
    wait(spin, 0.5)
    expect(Math.abs(spin.speed)).toBeLessThan(0.01)
    spin.pull(0.1, 0, 1)
    spin.step(FRAME)
    spin.release(false)
    expect(spin.speed).toBe(0)
  })
})
