import { describe, expect, it } from 'vitest'
import { SCENE } from '../profile/ProfileHead'
import { createRingCells, PLANET_PX, rasterRings } from '../profile/ProfileOrbit'
import { knowsReach, ringBasis, sampleReach, sceneReach } from '../profile/orbitGeometry'

const GRID = 160
const OUTER = 60

/** Ring cells at time t, with a fixed face-on basis set or the real turning planes. */
function raster(bases: { u: readonly number[]; v: readonly number[] }[]) {
  const cells = createRingCells(GRID)
  rasterRings(cells, GRID, OUTER, bases, 0.1, 0.5)
  return cells
}

describe('how far the orbit reaches', () => {
  it.each(['phone', 'desk'] as const)('is known ahead on a %s, and is what the sum gives', size => {
    const outer = SCENE[size].rings / 2
    for (const planet of [PLANET_PX[size].max / 2, 0]) {
      expect(knowsReach(outer, planet)).toBe(true)
      const summed = sampleReach(outer, planet)
      const known = sceneReach(outer, planet)
      for (const side of ['x', 'up', 'down', 'ringX', 'ringUp', 'ringDown'] as const) expect(known[side]).toBeCloseTo(summed[side], 9)
    }
  })
})

describe('orbit rings (U2e)', () => {
  it('draws each ring as one line whose weight and alpha follow depth', () => {
    // One ring tipped toward the viewer (near half at the bottom), the other two far out of the grid.
    const s = Math.sqrt(0.5)
    const tipped = { u: [1, 0, 0], v: [0, s, s] }
    const away = { u: [0, 0, 0], v: [0, 0, 0] }
    const cells = raster([tipped, away, away])
    const cx = GRID / 2
    // Column through the centre: count lit cells and the strongest alpha above (far) and below (near).
    let farCells = 0
    let nearCells = 0
    let farAlpha = 0
    let nearAlpha = 0
    for (let y = 0; y < GRID; y += 1) {
      const a = cells.alpha[y * GRID + cx]!
      if (a <= 0 || Math.abs(y - GRID / 2) < 4) continue
      if (y < GRID / 2) {
        farCells += 1
        farAlpha = Math.max(farAlpha, a)
      } else {
        nearCells += 1
        nearAlpha = Math.max(nearAlpha, a)
      }
    }
    expect(nearCells).toBeGreaterThan(farCells)
    expect(nearAlpha).toBeGreaterThan(farAlpha)
    // The near half lands further from the centre than the far half (perspective).
    let farY = -1
    let nearY = -1
    for (let y = 0; y < GRID; y += 1) {
      if (cells.alpha[y * GRID + cx]! > 0) {
        if (farY < 0) farY = y
        nearY = y
      }
    }
    expect(nearY - GRID / 2).toBeGreaterThan(GRID / 2 - farY)
    // Near cells sit on the front canvas, far cells on the back canvas.
    expect(cells.front[nearY * GRID + cx]).toBe(1)
    expect(cells.front[farY * GRID + cx]).toBe(0)
  })

  it('never stacks overlapping samples: a cell holds one alpha level, not a sum', () => {
    for (const t of [0, 7, 19, 33]) {
      const cells = raster([ringBasis(0, t), ringBasis(1, t), ringBasis(2, t)])
      expect(cells.count).toBeGreaterThan(100)
      for (let i = 0; i < cells.count; i += 1) {
        const a = cells.alpha[cells.touched[i]!]!
        expect(a).toBeGreaterThan(0)
        expect(a).toBeLessThanOrEqual(0.5 + 1e-6)
      }
    }
  })

  it('keeps every ring continuous: each lit cell has a lit neighbour', () => {
    const cells = raster([ringBasis(0, 11), ringBasis(1, 11), ringBasis(2, 11)])
    for (let i = 0; i < cells.count; i += 1) {
      const k = cells.touched[i]!
      const x = k % GRID
      const y = (k - x) / GRID
      let neighbours = 0
      for (let dy = -1; dy <= 1; dy += 1)
        for (let dx = -1; dx <= 1; dx += 1) {
          if (!dx && !dy) continue
          if (cells.alpha[(y + dy) * GRID + x + dx]! > 0) neighbours += 1
        }
      expect(neighbours).toBeGreaterThanOrEqual(1)
    }
  })
})
