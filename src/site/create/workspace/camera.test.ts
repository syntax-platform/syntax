// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest'
import { addWheel, applyWheel, fitBox, FIT_PAD, glide, NO_TURNS, toWorld, zoomAtPoint, ZOOM } from './camera'

const NONE = { top: 0, right: 0, bottom: 0, left: 0 }

describe('the camera', () => {
  it('zooming about a point keeps the world point under it still', () => {
    const cam = { x: 40, y: -20, zoom: 0.8 }
    const at = { x: 300, y: 200 }
    const before = toWorld(cam, at)
    const after = toWorld(zoomAtPoint(cam, at, 1.7), at)
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
  })

  it('never zooms past its limits', () => {
    expect(zoomAtPoint({ x: 0, y: 0, zoom: 1 }, { x: 0, y: 0 }, 100).zoom).toBe(ZOOM.max)
    expect(zoomAtPoint({ x: 0, y: 0, zoom: 1 }, { x: 0, y: 0 }, 0.001).zoom).toBe(ZOOM.min)
  })

  it('fits a box into the uncovered area, centred there, and never past 100%', () => {
    const stage = { width: 1200, height: 800 }
    const insets = { ...NONE, bottom: 80 }
    const box = { x: 100, y: 50, width: 2000, height: 600 }
    const cam = fitBox(box, stage, insets)
    expect(cam.zoom).toBeCloseTo((1200 - FIT_PAD * 2) / 2000)
    const centreX = cam.x + (box.x + box.width / 2) * cam.zoom
    const centreY = cam.y + (box.y + box.height / 2) * cam.zoom
    expect(centreX).toBeCloseTo(600)
    expect(centreY).toBeCloseTo((800 - 80) / 2)
    expect(fitBox({ x: 0, y: 0, width: 10, height: 10 }, stage, NONE).zoom).toBe(1)
  })

  it('sums a frame of wheel turns: a pan, or with Ctrl a zoom about the pointer', () => {
    const plain = { ctrlKey: false, metaKey: false, shiftKey: false }
    let turns = addWheel(NO_TURNS, { ...plain, deltaX: 3, deltaY: 10 }, { x: 0, y: 0 })
    turns = addWheel(turns, { ...plain, deltaX: 2, deltaY: 5 }, { x: 0, y: 0 })
    expect(applyWheel({ x: 0, y: 0, zoom: 1 }, turns)).toEqual({ x: -5, y: -15, zoom: 1 })
    const zoom = addWheel(NO_TURNS, { ...plain, ctrlKey: true, deltaX: 0, deltaY: -500 }, { x: 10, y: 10 })
    // One notch is clamped, so it never jumps further than exp(0.4).
    expect(applyWheel({ x: 0, y: 0, zoom: 1 }, zoom).zoom).toBeCloseTo(Math.exp(0.4))
  })

  it('a glide arrives', () => {
    let cam = { x: 0, y: 0, zoom: 1 }
    const to = { x: 400, y: -300, zoom: 2 }
    let frames = 0
    for (let done = false; !done; frames += 1) ({ camera: cam, done } = glide(cam, to))
    expect(cam).toEqual(to)
    expect(frames).toBeLessThan(40)
  })

  it('guards against zero-sized stages, invalid zoom, and non-finite wheel deltas', () => {
    expect(fitBox({ x: 0, y: 0, width: 600, height: 500 }, { width: 0, height: 0 }, NONE)).toEqual({ x: 0, y: 0, zoom: 1 })
    expect(zoomAtPoint({ x: 10, y: 20, zoom: 0 }, { x: 50, y: 50 }, 2).zoom).toBe(2)
    expect(zoomAtPoint({ x: 10, y: 20, zoom: 1 }, { x: 50, y: 50 }, Number.NaN).zoom).toBe(1)
    const plain = { ctrlKey: false, metaKey: false, shiftKey: false }
    const turns = addWheel(NO_TURNS, { ...plain, deltaX: Number.NaN, deltaY: Number.POSITIVE_INFINITY }, { x: 0, y: 0 })
    expect(applyWheel({ x: 0, y: 0, zoom: 1 }, turns)).toEqual({ x: 0, y: 0, zoom: 1 })
  })
})
