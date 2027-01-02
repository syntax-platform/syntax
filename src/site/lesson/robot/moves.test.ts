import { describe, expect, it } from 'vitest'
import { ACTS, type Once } from './acts'
import { FINGER, FLAT, moverOf, reaching, type Does, type Mover, type Pose } from './moves'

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
    const all: Does[] = ['rest', 'listen', 'talk', 'wait', 'think', 'sleep']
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
  it('puts the end of its finger on what it points at, with the hand on that side', () => {
    for (const [x, y, hand, other] of [[95, 6, 'right', 'left'], [-88, -30, 'left', 'right'], [104, 42, 'right', 'left']] as const) {
      const mover = steady()
      mover.does('talk')
      for (let n = 0; n < 90; n++) { mover.looksAt({ x: x / 100, y: y / 100 }, { x, y, finger: true }); mover.step(DT) }
      const { pose } = mover.step(DT), { angle, far, turned, points } = pose[hand]
      expect(points).toBeGreaterThan(0.9)
      expect(pose[other].points).toBeLessThan(0.1)
      const [tipX, tipY] = [Math.cos(angle) * far + Math.cos(turned) * FINGER, Math.sin(angle) * far * FLAT + Math.sin(turned) * FINGER]
      expect(Math.abs(tipX - Math.abs(x))).toBeLessThan(5)
      expect(Math.abs(tipY - y)).toBeLessThan(5)
    }
  })
  it('points straight at what is out of its reach, and goes no further than it may', () => {
    const { angle, far, turned } = reaching({ x: 300, y: -240, finger: true, most: 70 })
    expect(far).toBe(70)
    expect(Math.tan(turned)).toBeCloseTo((-240 - Math.sin(angle) * far * FLAT) / (300 - Math.cos(angle) * far), 5)
  })
  it('turns to you and comes nearer for what is not on the page', () => {
    const mover = steady()
    mover.does('talk')
    mover.toYou(true)
    const { pose } = play(mover, 1.2)
    expect(Math.abs(pose.yaw)).toBeLessThan(0.06)
    expect(pose.near).toBeGreaterThan(0.9)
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
