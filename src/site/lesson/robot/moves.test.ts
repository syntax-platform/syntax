import { describe, expect, it } from 'vitest'
import { ACTS, type Once } from './acts'
import { moverOf, type Does, type Mover, type Pose } from './moves'

const DT = 1 / 60
const play = (mover: Mover, seconds: number, each: (pose: Pose, n: number) => void = () => {}) => {
  let last = mover.step(DT)
  for (let n = 0; n < seconds / DT; n++) { last = mover.step(DT); each(last.pose, n) }
  return last
}
const steady = () => moverOf({ chance: () => 0.5 })

describe('the robot', () => {
  it.each(Object.keys(ACTS) as Once[])('goes through "%s" and back without a jump', what => {
    const mover = steady()
    let before = play(mover, 0.5).pose
    mover.plays(what)
    play(mover, 4, pose => {
      for (const part of ['yaw', 'pitch', 'roll', 'tall'] as const) expect(Math.abs(pose[part] - before[part]), part).toBeLessThan(0.26)
      for (const part of ['x', 'y', 'sunk'] as const) expect(Math.abs(pose[part] - before[part]), part).toBeLessThan(30)
      for (const side of ['left', 'right'] as const) expect(Math.abs(pose[side].far - before[side].far)).toBeLessThan(14)
      before = pose
    })
    expect(mover.playing).toBeNull()
    expect(before.sunk).toBeCloseTo(what === 'leave' ? 122 : 0, 0)
  })
  it('goes from anything it does to anything else without a jump', () => {
    const all: Does[] = ['rest', 'listen', 'talk', 'think', 'sleep']
    const mover = steady()
    let before = play(mover, 0.2).pose
    for (const from of all) for (const to of all) for (const does of [from, to]) {
      mover.does(does)
      play(mover, 0.3, pose => {
        for (const part of ['yaw', 'pitch', 'roll', 'tall', 'eyeX', 'eyeY'] as const) expect(Math.abs(pose[part] - before[part]), `${from} to ${to}: ${part}`).toBeLessThan(0.3)
        before = pose
      })
    }
  })
  it('opens its mouth with the voice, and closes it when the voice is quiet', () => {
    const mover = steady()
    mover.does('talk')
    mover.hears(0.9)
    expect(play(mover, 0.25).pose.say).toBeGreaterThan(0.7)
    mover.hears(0)
    expect(play(mover, 0.3).pose.say).toBeLessThan(0.08)
  })
  it('points with the hand on the side of what it speaks of', () => {
    for (const [x, hand, other] of [[2, 'right', 'left'], [-2, 'left', 'right']] as const) {
      const mover = steady()
      mover.does('talk')
      mover.looksAt({ x, y: -1 }, true)
      const { pose } = play(mover, 0.8)
      expect(pose[hand].points).toBeGreaterThan(0.9)
      expect(pose[other].points).toBeLessThan(0.1)
      expect(Math.sign(pose.yaw)).toBe(Math.sign(x))
    }
  })
  it('does the same on a slow phone as on a fast one', () => {
    const ends = [30, 120].map(rate => {
      const mover = steady()
      mover.does('listen')
      for (let n = 0; n < rate; n++) mover.step(1 / rate)
      return mover.step(1e-6).pose
    })
    for (const part of ['yaw', 'roll', 'open'] as const) expect(ends[0]![part]).toBeCloseTo(ends[1]![part], 1)
  })
  it('asks for no more pictures once nothing moves, and with reduced motion never leaves the ground', () => {
    const mover = moverOf({ chance: () => 0.99 })
    mover.calmly(true)
    mover.plays('great')
    let highest = 0
    // It stays glad for some seconds after a right answer.
    play(mover, 10, pose => { highest = Math.max(highest, pose.y) })
    expect(highest).toBe(0)
    let asked = 0
    for (let n = 0; n < 20 / DT; n++) asked += Number(mover.step(DT).more)
    // Only its blinks are left.
    expect(asked).toBeLessThan(5 / DT)
  })
})
