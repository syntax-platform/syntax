import { describe, expect, it } from 'vitest'
import { roverRun, type DriveRoverInput } from '@syntax-platform/course'
import { AXLE, direct, HALF, SIZE, TRACK } from './path'
import { APART, rideOf, shownIn, TICK, type Pose, type Print } from './ride'

const map: DriveRoverInput = {
  prompt: 'Drive.', roads: [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]], [[1, 0], [1, 2]]], start: { at: [0, 0], faces: 'east' }, goals: [[1, 1]],
  code: '___\n___\n___', answers: ['forward()', 'left()', 'forward()'],
}
const [F, L, R] = ['forward()', 'left()', 'right()']
const runOf = (put: string[], more: Partial<DriveRoverInput> = {}) => roverRun({ ...map, code: put.map(() => '___').join('\n'), answers: put, ...more }, put)!
const ride = (put: string[], more: Partial<DriveRoverInput> = {}) => rideOf(runOf(put, more), { x: 0, y: 0, faces: 1 })
const SECOND = 1000 / TICK
/** Roads and quarter turns a second, from tick to tick. */
const speeds = (poses: readonly Pose[]) => poses.slice(1).map((pose, i) => ({ goes: Math.hypot(pose.x - poses[i]!.x, pose.y - poses[i]!.y) * SECOND, turns: (pose.turn - poses[i]!.turn) * SECOND, looks: (pose.looks - poses[i]!.looks) * SECOND }))
const lit = (poses: readonly Pose[]) => poses.map(pose => pose.line).filter((line, i, all) => line !== all[i - 1])
const steady = (at: (ms: number) => Pose, long: number) => Array.from({ length: Math.floor(long / TICK) + 1 }, (_, i) => at(i * TICK))
const far = { goals: [[2, 2]] as [number, number][] }
const LOOP = { goals: [[2, 1]] as [number, number][], code: 'while ___:\n    forward()\n___\nwhile not at_goal():\n    forward()', answers: ['road_ahead()', 'left()'] }
const RIDES: [string, () => ReturnType<typeof ride>][] = [
  ['through a corner', () => ride([F, L, F])],
  ['through three corners', () => ride([F, L, F, R, F, L, F], { roads: [[[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]]], ...far })],
  ['turning on the spot', () => ride([L, F, F, R], far)],
  ['over the edge', () => ride([F, F, F])],
  ['over the edge after a turn', () => ride([F, R, F])],
  ['against a barrier', () => ride([F, F, F], { closed: [[[1, 0], [2, 0]]] })],
  ['round a loop', () => ride(LOOP.answers, LOOP)],
]

describe('the ride', () => {
  it.each(RIDES)('never jerks: %s', (_, make) => {
    const { poses, back } = make()
    const most = (all: readonly Pose[]) => {
      const now = speeds(all)
      const change = (key: 'goes' | 'turns' | 'looks') => Math.max(...now.slice(1).map((one, i) => Math.abs(one[key] - now[i]![key])))
      const swing = (key: keyof Pose) => Math.max(...all.slice(1).map((pose, i) => Math.abs(pose[key] - all[i]![key])))
      return { goes: change('goes'), turns: change('turns'), looks: change('looks'), low: swing('low'), swings: Math.max(...(['lean', 'roll', 'tip', 'whip', 'sway', 'front', 'rear'] as const).map(swing)) }
    }
    // The most that its speed changes from one tick to the next, of a full speed of 2.3 on its way and 4 on its way back.
    for (const [all, by] of [[most(poses), 1], [most(steady(back.at, back.long)), 2.2]] as const) {
      expect(all.goes).toBeLessThan(0.12 * by)
      expect(all.turns).toBeLessThan(0.45 * by)
      expect(all.looks).toBeLessThan(0.8 * by)
      expect(all.swings).toBeLessThan(0.07 * by)
      expect(all.low).toBeLessThan(0.02)
    }
  })
  it('ends where the program ends, facing the way it turned, at rest', () => {
    const end = ride([F, L, F]).poses.at(-1)!
    expect([end.x, end.y, end.turn].map(one => +one.toFixed(4))).toEqual([1, 1, 0])
    for (const key of ['lean', 'roll', 'low', 'whip', 'sway'] as const) expect(Math.abs(end[key])).toBeLessThan(0.02)
  })
  it('swings through a corner without a stop, slower, and lights the turn while it bends', () => {
    const { poses } = ride([F, L, F])
    const now = speeds(poses)
    const [into, out] = [poses.findIndex(pose => pose.line === 2), poses.findIndex(pose => pose.line === 3)]
    const slowest = Math.min(...now.slice(into, out).map(one => one.goes))
    expect(slowest).toBeGreaterThan(0.6)
    expect(slowest / Math.max(...now.map(one => one.goes))).toBeLessThan(0.55)
    expect(poses[into]!.turn).toBeGreaterThan(0.9)
    expect(poses[out]!.turn).toBeLessThan(0.45)
    expect((out - into) * TICK).toBeGreaterThan(250)
    expect(lit(poses)).toEqual([1, 2, 3])
  })
  it('turns its front wheels and its head before its body, and swings its mast and its body outwards', () => {
    const { poses } = ride([F, L, F])
    const first = (is: (pose: Pose) => boolean) => poses.findIndex(is)
    const body = first(pose => pose.turn < 0.95)
    expect(first(pose => pose.front < -0.1)).toBeLessThan(body)
    expect(first(pose => pose.looks < 0.9)).toBeLessThan(body)
    expect(Math.max(...poses.map(pose => pose.roll))).toBeGreaterThan(0.07)
    expect(Math.max(...poses.map(pose => pose.sway))).toBeGreaterThan(0.12)
    expect(poses.find(pose => Math.abs(pose.whip) > 0.05)!.whip).toBeLessThan(0)
  })
  it.each(RIDES.slice(0, 3))('keeps every wheel on the road: %s', (_, make) => {
    const roads = make === RIDES[1]![1] ? [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [2, 1]], [[2, 1], [2, 2]]] : [[[0, 0], [2, 0]], [[1, 0], [1, 2]], [[0, 0], [0, 2]], [[0, 2], [2, 2]]]
    const off = (x: number, y: number) => {
      const near = Math.min(...roads.map(([a, b]) => Math.max(Math.max(a![0]! - x, x - b![0]!), Math.max(a![1]! - y, y - b![1]!)) - HALF))
      if (near <= 0) return 0
      // The inner corner of two roads is filled up to a curve of a tenth.
      const [cx, cy] = [Math.abs(x - Math.round(x)) - HALF, Math.abs(y - Math.round(y)) - HALF]
      return cx < 0.1 && cy < 0.1 ? Math.max(0, 0.1 - Math.hypot(0.1 - cx, 0.1 - cy)) : near
    }
    for (const { x, y, turn } of make().poses) for (const a of [-AXLE, 0, AXLE]) for (const side of [-1, 1]) {
      const way = turn * (Math.PI / 2)
      const [on, out] = [a * SIZE, side * (TRACK + 0.03) * SIZE]
      expect(off(x + Math.sin(way) * on + Math.cos(way) * out, y + Math.cos(way) * on - Math.sin(way) * out)).toBeLessThan(0.012)
    }
  })
  it('turns on the spot only where it does not drive before and after, and winds up for it', () => {
    const { poses } = ride([L, F, F, R], far)
    expect(Math.max(...poses.slice(0, 60).map(pose => pose.turn))).toBeGreaterThan(1.02)
    const spins = speeds(poses).filter(one => Math.abs(one.turns) > 0.2)
    expect(Math.max(...spins.map(one => one.goes))).toBeLessThan(1e-6)
  })
  it('comes down on its springs as it reaches the goal, and tells at that moment', () => {
    const { poses, tells, reaches } = ride([F, L, F])
    expect(tells).toEqual({ home: true, ms: reaches(1, 1) })
    const at = poses[Math.round(tells.ms / TICK)]!
    expect(1 - at.y).toBeLessThan(0.033)
    expect(Math.max(...poses.slice(Math.round(tells.ms / TICK)).map(pose => pose.low))).toBeGreaterThan(0.04)
    expect(Math.max(...poses.slice(0, Math.round(tells.ms / TICK)).map(pose => pose.low))).toBe(0)
  })
  it('drops its nose over an edge, comes back, and shakes its head once', () => {
    const { poses, tells } = ride([F, F, F])
    expect(tells.home).toBe(false)
    expect(Math.max(...poses.map(pose => pose.tip))).toBeGreaterThan(0.2)
    expect(poses.at(-1)).toMatchObject({ x: 2, y: 0 })
    expect(Math.abs(poses.at(-1)!.tip)).toBeLessThan(0.02)
    const shakes = poses.slice(Math.round(tells.ms / TICK)).map(pose => pose.looks - pose.turn)
    expect(Math.min(...shakes)).toBeLessThan(-0.3)
    expect(Math.max(...shakes)).toBeGreaterThan(0.3)
    expect(shakes.at(-1)).toBeCloseTo(0, 2)
  })
  it('stops before a barrier, and does not tip', () => {
    const { poses } = ride([F, F, F], { closed: [[[1, 0], [2, 0]]] })
    expect(Math.max(...poses.map(pose => pose.x))).toBeCloseTo(1.255, 2)
    expect(poses.at(-1)!.x).toBeCloseTo(1.15)
    expect(poses.every(pose => pose.tip === 0)).toBe(true)
  })
  it('asks as it rolls, and stops for no question between two roads', () => {
    const { poses } = ride(LOOP.answers, LOOP)
    expect(lit(poses)).toEqual([1, 2, 1, 2, 1, 3, 4, 5])
    const at = poses.findIndex(pose => pose.x >= 1)
    expect(speeds(poses)[at]!.goes).toBeGreaterThan(1.9)
    const begun = poses.map(pose => pose.begun)
    expect(begun.every((one, i) => !i || (one >= begun[i - 1]! && one <= begun[i - 1]! + 1))).toBe(true)
  })
})

describe('the way back', () => {
  it.each(RIDES)('starts where it stands and ends at the start: %s', (_, make) => {
    const { poses, back } = make()
    const [from, to, end] = [back.at(0), back.at(back.long), poses.at(-1)!]
    expect(Math.hypot(from.x - end.x, from.y - end.y)).toBeLessThan(0.01)
    expect(Math.abs(from.turn - end.turn)).toBeLessThan(0.02)
    expect(Math.hypot(to.x, to.y)).toBeLessThan(1e-9)
    expect(((to.turn % 4) + 4) % 4).toBeCloseTo(1)
    expect(back.long).toBeLessThan(2600)
  })
  it('leaves out what only led round', () => {
    const round = direct(runOf([F, L, L, L, L, F, F], { goals: [[0, 2]] }))
    expect(round.map(step => step.does)).toEqual(['forward', 'forward', 'forward'])
  })
})

describe('the prints', () => {
  const { prints, long } = ride([F, L, F])
  const [left, right] = [-1, 1].map(side => prints.filter(print => print.side === side)) as [Print[], Print[]]
  it('are one line for each back wheel, evenly set, with no corner in it', () => {
    for (const line of [left, right]) line.slice(1).forEach((print, i) => {
      const was = line[i]!
      expect(Math.hypot(print.x - was.x, print.y - was.y)).toBeLessThan(APART * 1.06)
      expect(Math.hypot(print.x - was.x, print.y - was.y)).toBeGreaterThan(APART * 0.76)
      expect(Math.abs(Math.atan2(Math.sin(print.way - was.way), Math.cos(print.way - was.way)))).toBeLessThan(0.5)
      expect(print.ms).toBeGreaterThanOrEqual(was.ms)
      expect(print.ms).toBeLessThan(long)
    })
  })
  it('come out from under the wheels that leave them', () => {
    const { poses } = ride([F, L, F])
    for (const print of prints) {
      const { x, y, turn } = poses[Math.round(print.ms / TICK)]!
      const way = turn * (Math.PI / 2)
      const [on, out] = [-AXLE * SIZE, print.side * TRACK * SIZE]
      expect(Math.hypot(x + Math.sin(way) * on + Math.cos(way) * out - print.x, y + Math.cos(way) * on - Math.sin(way) * out - print.y)).toBeLessThan(0.085)
    }
  })
  it('are not left by a rover that only turns', () => { expect(ride([L, L, L]).prints).toEqual([]) })
})

describe('a long drive', () => {
  it('goes at its own pace when it is short', () => { expect(shownIn(9000).at(4321)).toBe(4321) })
  it('is soon over, never goes back, and starts and ends at its own pace', () => {
    const { long, at } = shownIn(24000)
    expect(long).toBeLessThan(12500)
    expect([at(0), at(3000), Math.round(at(long))]).toEqual([0, 3000, 24000])
    for (let ms = 16; ms < long; ms += 16) expect(at(ms)).toBeGreaterThan(at(ms - 16))
    expect(at(long) - at(long - 16)).toBeLessThan(20)
  })
})
