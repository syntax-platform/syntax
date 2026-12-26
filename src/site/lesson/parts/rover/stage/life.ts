// What makes the rover seem alive between two drives: it looks up at whoever opens the page, nods at a new command,
// blinks, and turns to them once it is over. The camera comes along and goes home. All of it rests when nothing happens.
import { turnedBy, type Pose, type Ride } from '../ride'
import type { Mood } from '../../stage3d/robot'
import { filmOf } from '../../stage3d/rest'
import type { Stage } from './stage'
import type { Prize } from './pads'
import { CATCH, caughtAt, LEAP } from './win'

export interface Now { pose: Pose; ride: Ride | null; ms: number; driving: boolean; back: boolean; mood: Mood; reached: readonly boolean[] }
export type Life = ReturnType<typeof lifeOf>

/** It goes to sleep this long after the last thing that happened. */
export const AWAKE = 9000
const GLANCE = [350, 2100] as const
const closer = (from: number, to: number, speed: number, dt: number) => to + (from - to) * Math.exp(-speed * dt)
/** How far south is from the way it faces, in quarter turns to the right: that is where the learner is. */
export const toUs = (turn: number) => { const by = (((2 - turn) % 4) + 4) % 4; return by > 2 ? by - 4 : by }
const NEVER = -1e9
/** Between two directions, the shorter way round, in quarter turns. */
const between = (from: number, to: number) => { const by = (((to - from) % 4) + 4) % 4; return by > 2 ? by - 4 : by }

/** `home` is told how many stars have flown into the count. */
export function lifeOf(stage: Pick<Stage, 'show' | 'size' | 'sharpen' | 'end' | 'goals'>, still: boolean, home: (stars: number) => void) {
  let now: Now | null = null
  let [follow, high, peek, lifts, prints] = [0, 0, 0, 0, 1]
  let [woke, nodded, told, drawn] = [performance.now(), -9999, 0, 0]
  /** How long the world has been seen to move. The sky, the flag and the star hang on it, so it only ever goes on. */
  let lived = 1
  /** How long ago the rover was at each goal: on its way there less than nothing, and after the ride it goes on. */
  let since: number[] = stage.goals.map(() => NEVER)
  let prize: Prize | null = null

  function paint(time: number, dt: number) {
    if (!now) return false
    lived += dt * 1000
    const { ride, ms, driving, back, mood, reached } = now
    const over = !driving && mood !== 'calm'
    const wins = !!ride?.tells.home && !back && (driving || mood === 'glad')
    since = stage.goals.map((goal, i) => {
      if (!ride || back || (!driving && !reached[i])) return NEVER
      if (still) return reached[i] ? (driving ? 0 : 9999) : NEVER
      const [was, gone] = [since[i]!, ms - ride.reaches(...goal)]
      return reached[i] && was > -40 ? was + dt * 1000 : driving ? gone : was + dt * 1000
    })
    if (!wins) prize = null
    else if (!prize && ride) {
      const goal = stage.goals.reduce((last, one, i) => (ride.reaches(...one) > ride.reaches(...stage.goals[last]!) ? i : last), 0)
      const { turn } = ride.at(Infinity)
      prize = { goal, faces: turn, by: toUs(turn) }
    }
    const won = prize ? since[prize.goal]! : NEVER
    const catching = prize && won > CATCH.from ? caughtAt(won, prize.faces, prize.by).rover : null
    // Its springs swing on after the ride is told.
    const pose = over && ride && catching && !still ? ride.at(ride.tells.ms + won) : now.pose
    if (still) { follow = high = 0; prints = 1; peek = over && mood !== 'glad' ? toUs(pose.turn) * (Math.PI / 2) : 0; lifts = 0 }
    else {
      const near = driving ? !back : !!catching && won < CATCH.lets
      follow = closer(follow, near ? 1 : 0, driving ? 3.4 : 2.2, dt)
      // The camera lifts its eyes to the star as well.
      high = closer(high, catching && won < CATCH.lets ? 1 : 0, 3.2, dt)
      const glance = !driving && time - woke > GLANCE[0] && time - woke < GLANCE[1]
      // It keeps its eyes on the star, then on us. After a wrong drive only its head turns: where it faces is part of the question.
      const looks = catching && won < CATCH.meets ? between(pose.turn + catching.round, catching.way) : !catching && (over || glance) ? toUs(pose.turn) : 0
      peek = closer(peek, looks * (Math.PI / 2), driving && !catching ? 14 : 11, dt)
      lifts = closer(lifts, catching?.lifts ?? 0, 12, dt)
      prints = back ? closer(prints, 0, 5, dt) : 1
    }
    const beat = (time - woke) % 3400
    const lids = still || driving || catching ? 0 : Math.max(0, 1 - Math.abs(beat - 1250) / 80)
    const gone = (time - nodded) / 1000
    // Its head goes down and up, and its body a little with it, so that it is seen on a small phone too.
    const nods = !still && gone < 0.85 ? Math.sin(gone * 11) * Math.exp(-gone * 4.5) * 0.62 : 0
    // Its shadow follows it at once. While it only blinks and the stars sway, a look now and then is enough.
    const moves = driving || (won > NEVER && won < CATCH.home + 400) || Math.abs(nods) > 0.004 || time - woke < 1200
    stage.show({
      pose: catching ? { ...turnedBy(pose, catching.round), wheels: Math.max(pose.wheels, catching.wheels) } : pose,
      mood: catching && won < CATCH.takes ? 'calm' : mood, up: catching?.up ?? 0, tall: catching?.tall ?? 1 - nods * 0.28,
      peek, lids, nod: nods - lifts, since: still && prize ? since.map((one, i) => (i === prize!.goal && one > 0 ? CATCH.lets - 200 : one)) : since, prize, follow, high, posed: still && !!prize, ms: still ? 0 : lived, ride, at: back ? Infinity : ms, prints, shade: moves || drawn++ % 5 === 0,
    })
    const landed = since.filter((one, i) => one >= (prize?.goal === i ? CATCH : LEAP).home).length
    if (landed !== told) home((told = landed))
    return !still && (driving || time - woke < AWAKE)
  }
  const { wake, end } = filmOf(paint, stage.sharpen)
  return {
    set(next: Now) {
      if (now && (now.driving !== next.driving || now.mood !== next.mood)) woke = performance.now() - (next.driving ? GLANCE[1] : 0)
      // Opened again after it was won, nothing is won once more.
      if (!now && !next.driving) since = next.reached.map(is => (is ? 9999 : NEVER))
      now = next
      wake()
    },
    /** A command was put in. */
    nod() { nodded = performance.now(); woke = Math.max(woke, nodded - GLANCE[1]); wake() },
    /** The page gives the picture another size. */
    size(width: number, height: number) { stage.size(width, height); paint(performance.now(), 0) },
    end() { end(); stage.end() },
  }
}
