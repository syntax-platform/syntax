import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { roadMapOf, roverRun, type DriveRoverInput } from '@syntax-platform/course'
import { rideOf, stillAt } from '../ride'
import { AWAKE, lifeOf } from './life'
import type { View } from './stage'
import { CATCH, caughtAt } from './win'

const lesson = { prompt: 'Drive.', roads: [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]], [[1, 0], [1, 2]]], start: { at: [0, 0], faces: 'east' }, goals: [[1, 1]], code: '___\n___\n___', answers: ['forward()', 'left()', 'forward()'] } as unknown as DriveRoverInput
const rideWith = (goals: [number, number][], tiles: string[]) => {
  const input = { ...lesson, goals } as DriveRoverInput
  roadMapOf(input)
  return rideOf(roverRun(input, tiles)!, { x: 0, y: 0, faces: 1 })
}

let time = 0
let next: FrameRequestCallback | null = null
beforeEach(() => {
  time = 1000
  next = null
  vi.spyOn(performance, 'now').mockImplementation(() => time)
  vi.stubGlobal('requestAnimationFrame', (draw: FrameRequestCallback) => { next = draw; return 1 })
  vi.stubGlobal('cancelAnimationFrame', () => { next = null })
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

/** The page as it drives, with every picture that is shown and every count that is told. */
function drive(goals: [number, number][], tiles: string[], still = false) {
  const ride = rideWith(goals, tiles)
  const [shown, told]: [View[], number[]] = [[], []]
  const life = lifeOf({ goals, show: view => { shown.push(view) }, size() {}, sharpen() {}, end() {} }, still, stars => told.push(stars))
  const reached = (ms: number) => goals.map(goal => ride.reaches(...goal) <= ms)
  const tick = () => { time += 1000 / 60; const draw = next; next = null; draw?.(time) }
  life.set({ pose: stillAt(0, 0, 1), ride: null, ms: 0, driving: false, back: false, mood: 'calm', reached: goals.map(() => false) })
  for (const from = time; !still && time - from < ride.long;) { const ms = time - from; life.set({ pose: ride.at(ms), ride, ms, driving: true, back: false, mood: 'calm', reached: reached(ms) }); tick() }
  life.set({ pose: ride.at(Infinity), ride, ms: Infinity, driving: false, back: false, mood: ride.tells.home ? 'glad' : 'sorry', reached: reached(Infinity) })
  const run = (ms: number) => { for (const from = time; time - from < ms;) tick() }
  const back = () => { for (const from = time; time - from < ride.back.long;) { const ms = time - from; life.set({ pose: ride.back.at(ms), ride, ms, driving: true, back: true, mood: 'calm', reached: goals.map(() => false) }); tick() } }
  return { ride, shown, told, run, back }
}

describe('the catch', () => {
  it.each([0, 1, 2, 3, -1])('ends with the rover on the ground, facing the learner, whichever way it came: %i', faces => {
    const by = ((((2 - faces) % 4) + 4) % 4 + 2) % 4 - 2 || (faces === 0 ? 2 : 0)
    const { rover, star } = caughtAt(CATCH.home, faces, by)
    expect((((faces + rover.round) % 4) + 4) % 4).toBeCloseTo(2)
    expect(rover.up).toBe(0)
    expect(rover.tall).toBeCloseTo(1, 1)
    expect(star).toMatchObject({ home: 1, done: true })
  })
  it('moves the star and the rover without a jump from one picture to the next', () => {
    for (let ms = CATCH.from; ms < CATCH.lets; ms += 8) {
      const [a, b] = [caughtAt(ms, 0, 2), caughtAt(ms + 8, 0, 2)]
      const place = ({ star }: typeof a) => [Math.sin(star.way * Math.PI / 2) * star.out, star.high, Math.cos(star.way * Math.PI / 2) * star.out]
      expect(Math.hypot(...place(a).map((one, i) => one - place(b)[i]!)), `${ms}`).toBeLessThan(0.06)
      expect(Math.abs(a.rover.up - b.rover.up)).toBeLessThan(0.05)
      expect(Math.abs(a.rover.round - b.rover.round)).toBeLessThan(0.2)
    }
  })
})

describe('a won drive', () => {
  it('tells the count once, when the star is in it', () => {
    const { ride, told, run } = drive([[1, 1]], ['forward()', 'left()', 'forward()'])
    run(CATCH.home - (ride.long - ride.tells.ms) - 60)
    expect(told).toEqual([])
    run(200)
    expect(told).toEqual([1])
    run(3000)
    expect(told).toEqual([1])
  })
  it('counts each star in its turn', () => {
    const { told, run } = drive([[1, 0], [1, 1]], ['forward()', 'left()', 'forward()'])
    run(4000)
    expect(told).toEqual([1, 2])
  })
  it('goes to sleep, and draws nothing more', () => {
    const { shown, run } = drive([[1, 1]], ['forward()', 'left()', 'forward()'])
    run(AWAKE + 200)
    const count = shown.length
    run(3000)
    expect(shown.length).toBe(count)
    expect(next).toBeNull()
  })
  it('with less motion is one picture: the star held over a rover that faces us, and the count told', () => {
    const { shown, told, run } = drive([[1, 1]], ['forward()', 'left()', 'forward()'], true)
    run(500)
    const last = shown.at(-1)!
    expect(((last.pose.turn % 4) + 4) % 4).toBeCloseTo(2)
    expect(caughtAt(last.since[0]!, last.prize!.faces, last.prize!.by).star).toMatchObject({ out: 0, home: 0, done: false })
    expect(last.posed).toBe(true)
    expect(told).toEqual([1])
    expect(next).toBeNull()
  })
})

describe('the world round the rover', () => {
  it('goes on without a jump when a drive begins, ends and goes back, and after a rest', () => {
    const { shown, run, back } = drive([[1, 1]], ['forward()', 'right()', 'forward()'])
    run(AWAKE + 3000)
    back()
    run(500)
    const steps = shown.slice(1).map((view, i) => view.ms - shown[i]!.ms)
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...steps)).toBeLessThanOrEqual(51)
  })
})

describe('a wrong drive', () => {
  it('catches nothing, and leaves the rover facing as the program left it', () => {
    const { ride, shown, told, run } = drive([[1, 1]], ['forward()', 'right()', 'forward()'])
    run(1500)
    expect(shown.every(view => !view.prize && !view.up && !view.posed)).toBe(true)
    expect(shown.at(-1)!.pose.turn).toBe(ride.at(Infinity).turn)
    expect(told).toEqual([])
  })
  it('lets its tracks go pale on the way back, and does not raise the dust of the way there again', () => {
    const { ride, shown, run, back } = drive([[1, 1]], ['forward()', 'right()', 'forward()'])
    run(500)
    const from = shown.length
    back()
    const home = shown.slice(from)
    expect(home.every(view => view.at > ride.long)).toBe(true)
    expect(home[3]!.prints).toBeGreaterThan(0.6)
    expect(home.at(-1)!.prints).toBeLessThan(0.05)
  })
})
