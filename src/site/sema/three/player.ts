import { MOVES, addMove, restPose, type Channel, type Move, type Pose } from './moves'

/**
 * Plays Sema's moves over time and returns the pose for each frame. No drawing here: the scene reads the pose.
 *
 * Three layers add up: a base loop (idle, think or sleepy), any number of one-off moves, and the look, which follows
 * a target on springs (the eyes get there first, the head turns after them). The comma also hangs on a spring, so it
 * trails every movement of the body: Sema's follow-through.
 */

interface Running {
  move: Move
  t: number
  id: number
}

/** A critically damped-ish spring on one number. */
class Spring {
  value = 0
  velocity = 0
  constructor(private stiffness: number, private damping: number) {}
  step(target: number, dt: number): number {
    const accel = (target - this.value) * this.stiffness - this.velocity * this.damping
    this.velocity += accel * dt
    this.value += this.velocity * dt
    return this.value
  }
  reset(value = 0) {
    this.value = value
    this.velocity = 0
  }
}

/** The longest step a frame may take, so a stalled tab does not jump. */
const MAX_DT = 1 / 20

export type CueListener = (moveName: string, cue: string) => void

export class SemaPlayer {
  private base: Move = MOVES.idle
  private baseT = 0
  private running: Running[] = []
  private nextId = 1
  /** Channels a finished move left behind (where a hop landed, a leave that shrank Sema away). */
  private kept = restPose()
  private lookTarget = { x: 0, y: 0 }
  private eyeX = new Spring(260, 26)
  private eyeY = new Spring(260, 26)
  private headX = new Spring(70, 13)
  private headY = new Spring(70, 13)
  private tailSpring = new Spring(140, 9)
  private lastX = 0
  private lastVX = 0
  private lastRoll = 0
  private readonly pose = restPose()
  onCue: CueListener | null = null

  /** The loop under everything else. */
  setBase(move: Move): void {
    if (move === this.base) return
    this.base = move
    this.baseT = 0
  }

  get baseName(): string {
    return this.base.name
  }

  /** Starts a one-off move and returns its id. A move with the same name that is still playing is replaced. */
  play(move: Move): number {
    this.running = this.running.filter(r => r.move.name !== move.name)
    const id = this.nextId++
    this.running.push({ move, t: 0, id })
    return id
  }

  stop(id?: number): void {
    this.running = id == null ? [] : this.running.filter(r => r.id !== id)
  }

  isPlaying(id: number): boolean {
    const r = this.running.find(entry => entry.id === id)
    return !!r && (r.move.hold ? r.t < r.move.duration : true)
  }

  /** Where Sema looks: -1 to 1 across and down the stage. */
  lookAt(x: number, y: number): void {
    this.lookTarget.x = Math.max(-1, Math.min(1, x))
    this.lookTarget.y = Math.max(-1, Math.min(1, y))
  }

  /** Puts Sema back at rest where it started, with nothing playing. */
  reset(): void {
    this.running = []
    this.kept = restPose()
    this.baseT = 0
    for (const s of [this.eyeX, this.eyeY, this.headX, this.headY, this.tailSpring]) s.reset()
    this.lastX = this.lastVX = this.lastRoll = 0
  }

  /** Advances by dt seconds and returns the pose (the same object every frame: read it, do not keep it). */
  step(dtSeconds: number): Pose {
    const dt = Math.min(Math.max(dtSeconds, 0), MAX_DT)
    const ms = dt * 1000
    const pose = this.pose
    for (const ch in pose) pose[ch as Channel] = this.kept[ch as Channel]

    this.baseT += ms
    addMove(pose, this.base, this.baseT)

    const still: Running[] = []
    for (const r of this.running) {
      const before = r.t
      r.t += ms
      const cues = r.move.cues
      if (cues && this.onCue) {
        for (const name in cues) {
          const at = cues[name]!
          if (before < at && r.t >= at) this.onCue(r.move.name, name)
        }
      }
      if (r.t >= r.move.duration && !r.move.loop && !r.move.hold) {
        // Keep what the move asked to keep, then drop it.
        if (r.move.persist) {
          const end = restPose()
          addMove(end, r.move, r.move.duration)
          for (const ch of r.move.persist) this.kept[ch] += end[ch]
        }
        continue
      }
      addMove(pose, r.move, Math.min(r.t, r.move.duration))
      still.push(r)
    }
    this.running = still

    // The look: eyes lead on a stiff spring, the head turns a third of the way on a slow one.
    pose.lookX += this.eyeX.step(this.lookTarget.x, dt)
    pose.lookY += this.eyeY.step(this.lookTarget.y, dt)
    pose.yaw += this.headX.step(this.lookTarget.x * 0.32, dt)
    pose.pitch += this.headY.step(this.lookTarget.y * 0.18, dt)

    // The comma trails the body: it swings against sideways acceleration and lags behind a roll.
    if (dt > 0) {
      const vx = (pose.x - this.lastX) / dt
      const ax = (vx - this.lastVX) / dt
      const rollRate = (pose.roll - this.lastRoll) / dt
      const target = Math.max(-0.7, Math.min(0.7, -ax * 0.012 - rollRate * 0.05))
      pose.tail += this.tailSpring.step(target, dt)
      this.lastX = pose.x
      this.lastVX = vx
      this.lastRoll = pose.roll
    }
    return pose
  }
}
