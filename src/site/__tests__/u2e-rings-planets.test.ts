import { describe, expect, it } from 'vitest'
import { createRingCells, rasterRings } from '../profile/ProfileOrbit'
import { ringBasis } from '../profile/orbitGeometry'
import { buildPlanetPalette } from '../ui/planet/palette'
import { renderPlanetArt, resolvePlanetMetrics } from '../ui/planet/renderPlanet'

const GRID = 160
const OUTER = 60

/** Ring cells at time t, with a fixed face-on basis set or the real turning planes. */
function raster(bases: { u: readonly number[]; v: readonly number[] }[]) {
  const cells = createRingCells(GRID)
  rasterRings(cells, GRID, OUTER, bases, 0.1, 0.5)
  return cells
}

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

describe('planet look (U2e)', () => {
  const palette = buildPlanetPalette(
    { light: '#cfe0ff', mid: '#7aa2ff', dark: '#1d55ee', rim: '#9fc0ff' },
    'blue',
    false,
    false,
    null,
  )

  it('lights the sphere with a day side and a night side', () => {
    const metrics = resolvePlanetMetrics(48, false)
    const art = renderPlanetArt({ initials: '', palette, metrics, phaseSec: 0, seed: 7, highlighted: false, ring: false, dark: false })
    const colors = new Set(art.cells.filter(Boolean))
    // Shadow, terminator, mid tones, light, highlight: a real ramp, not a flat disc.
    expect(colors.size).toBeGreaterThanOrEqual(5)
    // Upper left (lit) and lower right (night) differ.
    const at = (fx: number, fy: number) => art.cells[Math.round(fy * art.h) * art.w + Math.round(fx * art.w)]
    expect(at(0.32, 0.32)).not.toBe(at(0.7, 0.7))
  })

  it('draws no initials unless asked', () => {
    const metrics = resolvePlanetMetrics(48, false)
    const plain = renderPlanetArt({ initials: '', palette, metrics, phaseSec: 0, seed: 7, highlighted: false, ring: false, dark: false })
    const withText = renderPlanetArt({ initials: 'MA', palette, metrics, phaseSec: 0, seed: 7, highlighted: false, ring: false, dark: false })
    expect(plain.cells.filter(c => c === palette.letter).length).toBe(0)
    expect(withText.cells.filter(c => c === palette.letter).length).toBeGreaterThan(10)
  })

  it('gives a ringed planet one whole ring, behind and in front, that turns over time', () => {
    const metrics = resolvePlanetMetrics(40, true)
    const ringColors = new Set([palette.ringLit, palette.ringDark, palette.ramp[3]])
    const frames: string[] = []
    for (const t of [0, 2, 4, 6, 8]) {
      const art = renderPlanetArt({ initials: '', palette, metrics, phaseSec: t, seed: 3, highlighted: false, ring: true, dark: false })
      // Every column from the ring's left tip to its right tip has a ring or sphere cell: no breaks.
      let first = -1
      let last = -1
      for (let x = 0; x < art.w; x += 1) {
        let any = false
        for (let y = 0; y < art.h; y += 1) if (art.cells[y * art.w + x]) any = true
        if (any) {
          if (first < 0) first = x
          last = x
        }
      }
      for (let x = first; x <= last; x += 1) {
        let any = false
        for (let y = 0; y < art.h; y += 1) if (art.cells[y * art.w + x]) any = true
        expect(any).toBe(true)
      }
      // The ring spans past the sphere on both sides.
      const sphereW = metrics.gridH
      expect(last - first + 1).toBeGreaterThan(sphereW + 4)
      // Ring pixels exist above the centre line (back, behind) and below it (front).
      let above = 0
      let below = 0
      art.cells.forEach((c, i) => {
        if (!c || !ringColors.has(c)) return
        const y = Math.floor(i / art.w)
        if (y < art.h / 2) above += 1
        else below += 1
      })
      expect(above).toBeGreaterThan(0)
      expect(below).toBeGreaterThan(0)
      frames.push(art.cells.join(','))
    }
    // The ring's tilt changes over time.
    expect(new Set(frames).size).toBeGreaterThan(1)
  })
})
