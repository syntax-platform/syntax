import { expect, it } from 'vitest'
import { LitRenderer } from '../sema/pixel/renderer'
import { FRONT, MOVE_DURATION, sampleSemaMove } from '../sema/pixel/turn'
import { makeSemaCanvasSink, makeSemaFrames } from './sema-renderer-frames'

function drawPose(yaw?: number, pitch = 0, tailAlpha = 1, size = 128) {
  const ground = makeSemaCanvasSink(), tail = makeSemaCanvasSink(), head = makeSemaCanvasSink()
  const renderer = new LitRenderer(ground.canvas, tail.canvas, head.canvas)
  const { rig, extras, view } = makeSemaFrames(size, 'full')[0]!
  renderer.draw(
    { ...rig, tail: { ...rig.tail, alpha: tailAlpha } },
    { ...extras, rotation: yaw === undefined ? undefined : { yaw, pitch }, lookX: 0, lookY: 0 },
    view,
  )
  return { head: head.pixels!, tail: tail.pixels, ground: ground.pixels, balls: renderer.balls }
}

function countColor(pixels: Uint8ClampedArray, r: number, g: number, b: number) {
  let count = 0
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] === r && pixels[i + 1] === g && pixels[i + 2] === b && pixels[i + 3] === 255) count++
  }
  return count
}

it('uses the exact front renderer at zero and at a full revolution', () => {
  expect(drawPose(0)).toEqual(drawPose())
  expect(drawPose(360)).toEqual(drawPose())
})

it.each([24, 32, 48, 64, 96, 128])('keeps face art on the front and hides it at the back at %ipx', size => {
  const front = drawPose(32, 0, 1, size)
  const back = drawPose(180, 0, 1, size)
  expect(countColor(front.head, 33, 26, 72)).toBeGreaterThan(0)
  expect(countColor(back.head, 33, 26, 72)).toBe(0)
  expect(countColor(back.head, 80, 105, 206)).toBeGreaterThan(0)
})

it('turns the comma with the head and can hide it behind the head', () => {
  const front = drawPose(30)
  const side = drawPose(90)
  expect(front.balls[0]!.z).not.toEqual(side.balls[0]!.z)
  const toward = drawPose(15, 90)
  const away = drawPose(15, -90)
  expect(toward.balls[0]!.z).toBeGreaterThan(100)
  expect(away.balls[0]!.z).toBeLessThan(-100)
  expect(countColor(toward.head, 33, 26, 72)).toBe(0)
  expect(countColor(away.head, 33, 26, 72)).toBe(0)
})

it('crosses the two profiles on time and eases through a single loading turn', () => {
  expect(sampleSemaMove('turn', 230).yaw).toBe(90)
  expect(sampleSemaMove('turn', 570).yaw).toBe(270)
  expect(sampleSemaMove('turn', 820).yaw).toBeGreaterThan(360)
  expect(sampleSemaMove('turn', 1050)).toEqual(FRONT)
  expect(sampleSemaMove('loader', MOVE_DURATION.loader / 2)).toEqual({ yaw: 180, pitch: 8 })
  expect(sampleSemaMove('loader', 20).yaw).toBeLessThan(5)
  expect(sampleSemaMove('loader', 700).yaw).toBeGreaterThan(355)
  expect(sampleSemaMove('loader', 720)).toEqual(FRONT)
})

