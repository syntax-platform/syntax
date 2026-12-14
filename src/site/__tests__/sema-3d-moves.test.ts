import { describe, expect, it } from 'vitest'
import { CHANNELS, MOVES, addMove, bezier, finishMove, hopMove, restPose, sampleTrack, turnMove, type Move } from '../sema/three/moves'
import { SemaPlayer } from '../sema/three/player'

const ALL_ONE_OFFS: Move[] = [
  MOVES.appear, MOVES.wake, MOVES.talk, MOVES.curious, MOVES.wave, MOVES.nod, MOVES.unsure, MOVES.celebrate, MOVES.bounce,
  turnMove('yaw'), turnMove('pitch'), turnMove('roll'), hopMove(2), hopMove(-1),
]

function poseAt(move: Move, t: number) {
  const pose = restPose()
  addMove(pose, move, t)
  return pose
}

describe('Sema 3D curves', () => {
  it('a curve starts at 0, ends at 1 and climbs in between', () => {
    for (const curve of [[0.5, 0, 0.5, 1], [0, 0.85, 0.15, 1], [0.13, 0, 0, 1]] as const) {
      expect(bezier(curve, 0)).toBeCloseTo(0, 5)
      expect(bezier(curve, 1)).toBeCloseTo(1, 5)
      let last = -Infinity
      for (let x = 0; x <= 1; x += 0.05) {
        const y = bezier(curve, x)
        expect(y).toBeGreaterThanOrEqual(last - 1e-6)
        last = y
      }
    }
  })

  it('a track holds its ends and steps on a hold key', () => {
    const keys = [[100, 1], [200, 3, 'hold'], [300, 5]] as const
    expect(sampleTrack(keys, 0)).toBe(1)
    expect(sampleTrack(keys, 150)).toBeCloseTo(2, 5)
    expect(sampleTrack(keys, 250)).toBe(3)
    expect(sampleTrack(keys, 400)).toBe(5)
  })
})

describe('Sema 3D moves', () => {
  it('appear starts from nothing and wake starts with its eyes shut', () => {
    expect(poseAt(MOVES.appear, 0).scale).toBe(-1)
    expect(poseAt(MOVES.wake, 0).lid).toBe(1)
  })

  it('every other one-off move starts at rest, and every one ends at rest, a full turn or a landing', () => {
    for (const move of ALL_ONE_OFFS) {
      const start = poseAt(move, 0)
      const end = poseAt(move, move.duration)
      for (const ch of CHANNELS) {
        if (move !== MOVES.appear && move !== MOVES.wake) expect(start[ch], `${move.name} ${ch} at 0`).toBeCloseTo(0, 5)
        const kept = move.persist?.includes(ch)
        const turned = Math.abs(end[ch]) > 6 && Math.abs(Math.abs(end[ch]) - Math.PI * 2) < 1e-6
        if (!kept && !turned) expect(end[ch], `${move.name} ${ch} at the end`).toBeCloseTo(0, 5)
      }
    }
  })

  it('the loops meet themselves, so nothing jumps when they wrap', () => {
    for (const move of [MOVES.idle, MOVES.think, MOVES.sleepy]) {
      const a = poseAt(move, 0)
      const b = poseAt(move, move.duration - 1e-6)
      for (const ch of CHANNELS) expect(b[ch], `${move.name} ${ch}`).toBeCloseTo(a[ch], 3)
    }
  })

  it('the welcome gets the timings it asked for', () => {
    expect(MOVES.wake.duration).toBeLessThan(600 + 1)
    expect(MOVES.talk.duration).toBe(400)
    expect(MOVES.curious.duration).toBe(600)
    expect(MOVES.celebrate.duration).toBeGreaterThanOrEqual(1200)
    expect(MOVES.celebrate.duration).toBeLessThanOrEqual(1600)
  })

  it('every move is in milliseconds a person can follow', () => {
    for (const move of [...ALL_ONE_OFFS, MOVES.leave, finishMove('yaw')]) {
      expect(move.duration).toBeGreaterThanOrEqual(300)
      expect(move.duration).toBeLessThanOrEqual(4000)
    }
  })
})

describe('Sema 3D player', () => {
  const run = (player: SemaPlayer, ms: number) => {
    for (let t = 0; t < ms; t += 16) player.step(0.016)
  }

  it('a hop leaves Sema where it landed', () => {
    const player = new SemaPlayer()
    player.play(hopMove(1.5))
    run(player, 2000)
    expect(player.step(0.016).x).toBeCloseTo(1.5, 5)
    player.play(hopMove(-1.5))
    run(player, 2000)
    expect(player.step(0.016).x).toBeCloseTo(0, 5)
  })

  it('the finish calls its moments once, in order, and stays on its last frame', () => {
    const player = new SemaPlayer()
    const heard: string[] = []
    player.onCue = (move, cue) => heard.push(`${move}:${cue}`)
    const id = player.play(finishMove('roll'))
    run(player, 5000)
    expect(heard).toEqual(['finish:reveal', 'finish:landed'])
    expect(player.isPlaying(id)).toBe(false)
    expect(player.step(0.016).squint).toBeCloseTo(1, 5)
  })

  it('a stalled tab does not make Sema jump', () => {
    const player = new SemaPlayer()
    player.play(MOVES.celebrate)
    const before = player.step(0.016).y
    const after = player.step(30).y
    expect(Math.abs(after - before)).toBeLessThan(0.2)
  })

  it('reset puts Sema back at rest with nothing playing', () => {
    const player = new SemaPlayer()
    player.play(hopMove(2))
    player.play(MOVES.wave)
    run(player, 300)
    player.reset()
    player.setBase({ name: 'still', duration: 1000, loop: true, tracks: {} })
    const pose = player.step(0.016)
    for (const ch of CHANNELS) expect(Math.abs(pose[ch]), ch).toBeLessThan(1e-6)
  })
})
