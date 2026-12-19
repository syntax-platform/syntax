/**
 * Sema's moves, as data. A move is a set of tracks; a track is keys on one channel of the pose; every key carries the
 * curve that leads to the next key. Moves add to Sema's rest pose, so any number can play at once and each one starts
 * and ends at rest (a channel listed in `persist` keeps its last value, which is how a hop leaves Sema somewhere new).
 *
 * Units: lengths are head radii (the head is 1 wide from its centre to its side), angles are radians, times are ms.
 * Timings are written down in plan/blueprints/sema-3d.md.
 */

export type Channel =
  | 'x' // sideways travel
  | 'y' // height above rest
  | 'scale' // overall size, added to 1 (-1 is gone)
  | 'stretch' // tall and thin above 0, short and wide below 0
  | 'yaw' // turn about the up axis
  | 'pitch' // nod forward
  | 'roll' // tip sideways, in the picture plane
  | 'lookX' // the face slides round the head (-1 left, 1 right)
  | 'lookY' // (-1 up, 1 down)
  | 'lid' // 0 open, 1 shut
  | 'squint' // 0 round eyes, 1 happy closed arcs
  | 'mouth' // 0 small smile, 1 open laugh
  | 'blush' // 0 to 1
  | 'tail' // the comma swings about where it hangs (radians)
  | 'tailDrop' // the comma hangs further below the head
  | 'glow' // 0 to 1, the light inside Sema

export const CHANNELS: readonly Channel[] = [
  'x', 'y', 'scale', 'stretch', 'yaw', 'pitch', 'roll', 'lookX', 'lookY',
  'lid', 'squint', 'mouth', 'blush', 'tail', 'tailDrop', 'glow',
]

export type Pose = Record<Channel, number>

export function restPose(): Pose {
  const pose = {} as Pose
  for (const ch of CHANNELS) pose[ch] = 0
  return pose
}

/** Control points of a cubic bezier from (0,0) to (1,1), as in CSS. `'hold'` keeps the value until the next key. */
export type Curve = readonly [number, number, number, number] | 'hold'

/** [time in ms, value, curve to the next key]. Without a curve the segment eases in and out. */
export type Key = readonly [number, number, Curve?]

export interface Move {
  name: string
  /** Length in ms. A looping move starts again at 0 after this. */
  duration: number
  loop?: boolean
  tracks: Partial<Record<Channel, readonly Key[]>>
  persist?: readonly Channel[]
  /** Stays on its last frame when it ends, until it is stopped or replaced (the finish keeps beaming). */
  hold?: boolean
  /** Named moments, for a page that waits on one (the finish reveals its title at `reveal`). */
  cues?: Readonly<Record<string, number>>
}

export const EASE: Curve = [0.5, 0, 0.5, 1]

/** Progress (0 to 1) along a cubic bezier at time fraction x, solved for x by Newton's method then bisection. */
export function bezier(curve: Curve, x: number): number {
  if (curve === 'hold') return 0
  if (x <= 0) return 0
  if (x >= 1) return 1
  const [x1, y1, x2, y2] = curve
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t
  let t = x
  for (let i = 0; i < 8; i++) {
    const err = sx(t) - x
    if (Math.abs(err) < 1e-6) return ((ay * t + by) * t + cy) * t
    const d = (3 * ax * t + 2 * bx) * t + cx
    if (Math.abs(d) < 1e-6) break
    t -= err / d
  }
  let lo = 0, hi = 1
  t = x
  for (let i = 0; i < 30; i++) {
    const v = sx(t)
    if (Math.abs(v - x) < 1e-6) break
    if (v < x) lo = t
    else hi = t
    t = (lo + hi) / 2
  }
  return ((ay * t + by) * t + cy) * t
}

/** The value of a track at time t (ms). Before the first key it holds the first value, after the last the last. */
export function sampleTrack(keys: readonly Key[], t: number): number {
  if (keys.length === 0) return 0
  const first = keys[0]!
  if (t <= first[0]) return first[1]
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i]!
    const b = keys[i + 1]!
    if (t < b[0]) {
      const curve = a[2] ?? EASE
      if (curve === 'hold') return a[1]
      const span = b[0] - a[0]
      return a[1] + (b[1] - a[1]) * bezier(curve, span > 0 ? (t - a[0]) / span : 1)
    }
  }
  return keys[keys.length - 1]![1]
}

/** Adds a move's contribution at time t into `into`. */
export function addMove(into: Pose, move: Move, t: number): void {
  const local = move.loop ? ((t % move.duration) + move.duration) % move.duration : t
  for (const ch of CHANNELS) {
    const keys = move.tracks[ch]
    if (keys) into[ch] += sampleTrack(keys, local)
  }
}

const TAU = Math.PI * 2

// Curves used again and again. Names say what they feel like.
/** Leaves at once and spends its time settling: launches and pops. */
const SNAP: Curve = [0, 0.85, 0.15, 1]
/** Fast out, long settle: sparks flying, a hop leaving the ground. */
const SHOOT: Curve = [0, 0.4, 0, 1]
/** Gathers speed and lands hard: falling. */
const FALL: Curve = [0.5, 0, 1, 1]
/** Gathers for a moment, then whips round and eases into the end: a spin. */
const WIND: Curve = [0.13, 0, 0, 1]
/** Lids open with a hair of overshoot. */
const LID_OPEN: Curve = [0.5, 0, 1, 1.04]

/** A wobble that halves each beat: the settle after a landing or a big turn. */
function wobble(start: number, beat: number, amp: number, beats = 5): Key[] {
  const keys: Key[] = [[start, 0]]
  let a = amp
  for (let i = 1; i <= beats; i++) {
    keys.push([start + i * beat, i % 2 ? a : -a])
    a *= 0.55
  }
  keys.push([start + (beats + 1) * beat, 0])
  return keys
}

/** Shut, hold, open: one blink starting at t. */
function blink(t: number): Key[] {
  return [[t, 0], [t + 70, 1, 'hold'], [t + 160, 1, LID_OPEN], [t + 320, 0]]
}

export const MOVES = {
  /** Rest with life in it: breathing, a sway, a glance, two blinks. 6 s loop. */
  idle: {
    name: 'idle',
    duration: 6000,
    loop: true,
    tracks: {
      y: [[0, 0], [1000, 0.045], [2000, 0], [3000, 0.045], [4000, 0], [5000, 0.045], [6000, 0]],
      stretch: [[0, 0], [1000, 0.012], [2000, 0], [3000, 0.012], [4000, 0], [5000, 0.012], [6000, 0]],
      roll: [[0, 0], [1500, 0.025], [4500, -0.025], [6000, 0]],
      // The comma trails the breath by about a fifth of a second.
      tail: [[0, 0], [200, 0], [1200, 0.04], [2200, 0], [3200, -0.04], [4200, 0], [5200, 0.04], [6000, 0]],
      lid: [...blink(2400), ...blink(5150)],
      lookX: [[0, 0], [3300, 0], [3900, 0.35, 'hold'], [4700, 0.35], [5200, 0]],
      lookY: [[0, 0], [3300, 0], [3900, 0.12, 'hold'], [4700, 0.12], [5200, 0]],
    },
  },

  /** Pops into being from a point: squashed tall, overshoots wide, the comma swings in after it. 1,100 ms. */
  appear: {
    name: 'appear',
    duration: 1100,
    tracks: {
      scale: [[0, -1, SNAP], [280, 0.08], [520, 0]],
      stretch: [[0, 0.4, SNAP], [300, -0.14], [460, 0.05], [700, 0]],
      y: [[0, -0.35, SNAP], [320, 0.22], [700, 0]],
      roll: [[0, 0.3, SNAP], [420, -0.07], [760, 0]],
      tail: [[0, -0.6, SNAP], [380, 0.3], [620, -0.12], [860, 0.05], [1100, 0]],
      lid: [[0, 1, 'hold'], [330, 1, LID_OPEN], [460, 0]],
      blush: [[0, 0], [460, 0], [600, 1], [1100, 0]],
    },
  },

  /**
   * Wakes up where it stood: eyes shut, one blink open, one small hop. 600 ms. Meant to follow a fade-in, so it starts
   * at full size.
   */
  wake: {
    name: 'wake',
    duration: 600,
    tracks: {
      lid: [[0, 1, 'hold'], [150, 1, LID_OPEN], [240, 0]],
      y: [[0, 0], [160, -0.04, SNAP], [330, 0.32, FALL], [500, 0]],
      stretch: [[0, 0], [160, -0.14, SNAP], [240, 0.14], [330, 0], [480, 0.05, SNAP], [520, -0.12], [600, 0]],
      tail: [[0, 0], [160, 0.2], [330, -0.22], [500, 0.14], [600, 0]],
    },
  },

  /** Says something: narrows a little and lifts its face, then settles. 400 ms, once per line. */
  talk: {
    name: 'talk',
    duration: 400,
    tracks: {
      y: [[0, 0], [160, 0.08], [400, 0]],
      stretch: [[0, 0], [140, 0.05], [400, 0]],
      lookY: [[0, 0], [160, -0.2], [400, 0]],
      tail: [[0, 0], [180, -0.1], [400, 0]],
    },
  },

  /** Huh? A quick head tilt with wide eyes, then back. 600 ms. */
  curious: {
    name: 'curious',
    duration: 600,
    tracks: {
      roll: [[0, 0], [180, 0.22, SNAP], [330, 0.15], [600, 0]],
      y: [[0, 0], [120, 0.05], [320, 0]],
      lookY: [[0, 0], [180, -0.15], [600, 0]],
      tail: [[0, 0], [180, -0.25], [360, 0.12], [600, 0]],
    },
  },

  /** Shrinks away after a little hop. 420 ms. Ends gone (scale -1 persists). */
  leave: {
    name: 'leave',
    duration: 420,
    persist: ['scale'],
    tracks: {
      y: [[0, 0], [160, 0.14], [260, -0.12]],
      stretch: [[0, 0], [160, -0.12, SNAP], [260, 0.35]],
      scale: [[0, 0], [200, 0, [0.6, 0, 1, 1]], [420, -1]],
      lid: [[0, 0], [120, 1]],
    },
  },

  /** Waves with its comma, since a semicolon has no hands. 1,600 ms. */
  wave: {
    name: 'wave',
    duration: 1600,
    tracks: {
      tail: [[0, 0], [180, 0.55], [340, -0.25], [500, 0.5], [660, -0.2], [820, 0.4], [1000, -0.1], [1300, 0]],
      roll: [[0, 0], [300, -0.12], [1100, -0.1], [1500, 0]],
      y: [[0, 0], [250, 0.06], [1100, 0.06], [1500, 0]],
      squint: [[0, 0], [220, 1, 'hold'], [1150, 1], [1400, 0]],
      mouth: [[0, 0], [220, 0.6], [1150, 0.6], [1400, 0]],
      blush: [[0, 0], [300, 0.8], [1200, 0.8], [1600, 0]],
    },
  },

  /** A small yes: two quick nods with happy eyes. 1,000 ms. */
  nod: {
    name: 'nod',
    duration: 1000,
    tracks: {
      pitch: [[0, 0], [130, 0.22], [260, -0.05], [390, 0.18], [560, 0]],
      y: [[0, 0], [130, -0.05], [260, 0.03], [390, -0.04], [560, 0]],
      tail: [[0, 0], [200, -0.15], [360, 0.12], [520, -0.06], [700, 0]],
      squint: [[0, 0], [120, 1, 'hold'], [700, 1], [900, 0]],
      blush: [[0, 0], [200, 0.7], [1000, 0]],
    },
  },

  /** Not quite: eyes drop and look aside, the comma droops. 1,600 ms. */
  unsure: {
    name: 'unsure',
    duration: 1600,
    tracks: {
      lookX: [[0, 0], [350, 0.45, 'hold'], [1100, 0.45], [1500, 0]],
      lookY: [[0, 0], [350, 0.4, 'hold'], [1100, 0.4], [1500, 0]],
      lid: [[0, 0], [350, 0.3, 'hold'], [1150, 0.3], [1450, 0]],
      y: [[0, 0], [400, -0.08], [1150, -0.08], [1500, 0]],
      stretch: [[0, 0], [400, -0.05], [1150, -0.05], [1500, 0]],
      tail: [[0, 0], [400, 0.18], [1150, 0.18], [1550, 0]],
      roll: [[0, 0], [400, 0.05], [1150, 0.05], [1500, 0]],
    },
  },

  /** Looks up and away with half-shut eyes, swaying: working something out. 3,200 ms loop. */
  think: {
    name: 'think',
    duration: 3200,
    loop: true,
    tracks: {
      lookX: [[0, -0.4], [1600, 0.35], [3200, -0.4]],
      lookY: [[0, -0.55], [800, -0.65], [1600, -0.5], [2400, -0.65], [3200, -0.55]],
      lid: [[0, 0.32], [3200, 0.32]],
      roll: [[0, 0.07], [1600, -0.05], [3200, 0.07]],
      yaw: [[0, -0.12], [1600, 0.1], [3200, -0.12]],
      y: [[0, 0.02], [800, -0.04], [1600, 0.02], [2400, -0.04], [3200, 0.02]],
      tail: [[0, 0.1], [1800, -0.12], [3200, 0.1]],
    },
  },

  /** Heavy lids, slow deep breaths, a nod off and a jerk awake. 4,400 ms loop. */
  sleepy: {
    name: 'sleepy',
    duration: 4400,
    loop: true,
    tracks: {
      lid: [[0, 0.72], [2400, 0.86], [2900, 1, 'hold'], [3150, 1, SNAP], [3300, 0.55], [4400, 0.72]],
      pitch: [[0, 0.08], [2400, 0.14], [2900, 0.3, SNAP], [3150, -0.06], [3600, 0.1], [4400, 0.08]],
      y: [[0, 0], [1200, -0.07], [2400, -0.02], [2900, -0.1, SNAP], [3150, 0.05], [4400, 0]],
      stretch: [[0, -0.02], [1200, -0.05], [2400, -0.02], [3150, 0.06], [3600, -0.02], [4400, -0.02]],
      roll: [[0, 0.06], [2200, 0.09], [3150, -0.02], [4400, 0.06]],
      tail: [[0, 0], [2900, 0, SNAP], [3150, -0.3], [3450, 0.15], [3800, -0.05], [4400, 0]],
    },
  },

  /** Jumps, turns all the way round in the air in under 700 ms, lands with a happy squint. 1,600 ms. */
  celebrate: {
    name: 'celebrate',
    duration: 1600,
    tracks: {
      stretch: [[0, 0], [200, -0.18, SNAP], [300, 0.3], [560, 0], [880, 0, SNAP], [930, -0.22], [1080, 0.06], [1250, 0]],
      y: [[0, 0], [200, -0.1, SNAP], [560, 0.95], [700, 0.95, FALL], [930, 0]],
      roll: [[0, 0], [260, 0, WIND], [950, TAU + 0.26], [1200, TAU - 0.06], [1380, TAU]],
      tail: [[0, 0], [300, -0.5], [600, 0.2], ...wobble(930, 110, 0.35, 4).slice(1)],
      lid: [[0, 0], [150, 0.5], [260, 0]],
      squint: [[0, 0], [300, 1, 'hold'], [1350, 1], [1600, 0]],
      mouth: [[0, 0], [300, 1, 'hold'], [1350, 1], [1600, 0]],
      blush: [[0, 0], [400, 1], [1300, 1], [1600, 0]],
      glow: [[0, 0], [560, 0.6], [1400, 0]],
    },
  },

  /** A hop on the spot, to say "over here". 900 ms. */
  bounce: {
    name: 'bounce',
    duration: 900,
    tracks: {
      stretch: [[0, 0], [130, -0.15, SNAP], [230, 0.2], [430, 0], [520, 0, SNAP], [560, -0.16], [700, 0.04], [850, 0]],
      y: [[0, 0], [130, -0.08, SNAP], [380, 0.5], [420, 0.5, FALL], [560, 0]],
      tail: [[0, 0], [230, -0.35], [430, 0.15], [620, -0.2], [760, 0.08], [900, 0]],
    },
  },
} satisfies Record<string, Move>

export type MoveName = keyof typeof MOVES

/**
 * A wind-up then one full turn about an axis, landing with an overshoot and a settle. Used alone and in the finish.
 * The turn takes 1,000 ms from lift to landing; the whole move 1,900 ms.
 */
export function turnMove(axis: 'yaw' | 'pitch' | 'roll'): Move {
  const name = axis === 'yaw' ? 'spin' : axis === 'pitch' ? 'flip' : 'twirl'
  return {
    name,
    duration: 1900,
    tracks: {
      // Wind-up: lift a little and squeeze, then drop hard just before the turn.
      y: [[0, 0], [280, 0.1], [330, 0.1, [0.8, 0, 0.6, 1]], [400, -0.08, SNAP], [700, 0.55], [880, 0.55, FALL], [1100, 0]],
      stretch: [[0, 0], [280, 0.05], [400, -0.16, SNAP], [480, 0.22], [800, 0], [1060, 0, SNAP], [1110, -0.18], [1260, 0.05], [1420, 0]],
      [axis]: [[0, 0], [400, 0, WIND], [1100, TAU + 0.22], [1350, TAU - 0.05], [1550, TAU]],
      lid: [[0, 0], [280, 0.45], [400, 0], [700, 0], [760, 1, 'hold'], [820, 1, LID_OPEN], [920, 0]],
      tail: [[0, 0], [400, 0.4], [700, -0.3], ...wobble(1100, 110, 0.32, 4).slice(1)],
      squint: [[0, 0], [1100, 0], [1180, 1, 'hold'], [1700, 1], [1900, 0]],
      blush: [[0, 0], [1100, 0], [1250, 1], [1900, 0]],
    },
  }
}

/**
 * Travel: crouch, leap along an arc leaning into it, turn towards where it goes, land squashed, settle.
 * `dx` is in head radii. 300 ms of flight per head radius, from 420 to 900 ms; the move is 1,440 ms at most.
 */
export function hopMove(dx: number): Move {
  const dir = dx === 0 ? 0 : Math.sign(dx)
  const dist = Math.abs(dx)
  const flight = Math.round(Math.min(900, Math.max(420, 300 * dist)))
  const up = 140
  const land = up + flight
  const height = Math.min(0.9, 0.25 + 0.22 * dist)
  return {
    name: 'hop',
    duration: land + 400,
    persist: ['x'],
    tracks: {
      x: [[0, 0], [up, 0, [0.35, 0, 0.25, 1]], [land, dx]],
      y: [[0, 0], [up, -0.06, [0.15, 0.6, 0.4, 1]], [up + flight * 0.45, height, [0.55, 0, 0.9, 0.7]], [land, 0]],
      stretch: [[0, 0], [up, -0.16, SNAP], [up + 90, 0.18], [up + flight * 0.5, 0], [land - 40, 0.08, SNAP], [land + 30, -0.18], [land + 170, 0.05], [land + 300, 0]],
      roll: [[0, 0], [up, 0.06 * dir], [up + flight * 0.4, -0.16 * dir], [land, 0.05 * dir], [land + 200, 0]],
      yaw: [[0, 0], [up, 0.45 * dir], [land, 0.4 * dir], [land + 300, 0]],
      lookX: [[0, 0], [up - 80, 0.7 * dir, 'hold'], [land, 0.7 * dir], [land + 300, 0]],
      tail: [[0, 0], [up, 0.25 * dir], [up + flight * 0.5, 0.5 * dir], [land, -0.15 * dir], ...wobble(land, 100, 0.25 * dir, 3).slice(1)],
    },
  }
}

/**
 * The finish of a course, for Sema. 0 to 1,000 ms charge (sunk into the light, eyes shut, trembling); launch at 1,000;
 * the signature turn at 1,500 to 2,450; landing at 2,850; settled and beaming by 3,500. Cue `reveal` at the launch.
 */
export function finishMove(axis: 'yaw' | 'pitch' | 'roll'): Move {
  const shake: Key[] = [[0, 0], [400, 0]]
  for (let t = 467, i = 0; t < 1000; t += 67, i++) shake.push([t, i % 2 ? -0.035 : 0.035])
  shake.push([1000, 0])
  return {
    name: 'finish',
    duration: 3600,
    hold: true,
    cues: { reveal: 1000, landed: 2850 },
    tracks: {
      x: shake,
      y: [[0, 0], [300, -0.35], [1000, -0.42, SNAP], [1500, 1.7], [2450, 1.5, FALL], [2850, 0]],
      stretch: [[0, 0], [300, -0.1], [1000, -0.16, SNAP], [1080, 0.34], [1450, 0], [2800, 0, SNAP], [2860, -0.24], [3020, 0.07], [3200, -0.02], [3400, 0]],
      [axis]: [[0, 0], [1500, 0, WIND], [2250, TAU + 0.26], [2550, TAU - 0.06], [2750, TAU]],
      lid: [[0, 0], [300, 0.85, 'hold'], [1000, 0.85, LID_OPEN], [1120, 0]],
      tail: [[0, 0], [1000, 0, SNAP], [1100, -0.55], [1450, 0.15], [1550, 0.4], [2250, -0.35], [2500, 0], ...wobble(2850, 110, 0.35, 4).slice(1)],
      squint: [[0, 0], [2850, 0], [2920, 1, 'hold'], [3600, 1]],
      mouth: [[0, 0], [1100, 0.7], [2850, 0.7], [2950, 1, 'hold'], [3600, 1]],
      blush: [[0, 0], [1000, 0], [1300, 1, 'hold'], [3600, 1]],
      glow: [[0, 0], [300, 0.4], [1000, 1, SNAP], [1700, 0.5], [3000, 0.2], [3600, 0.2]],
    },
  }
}
