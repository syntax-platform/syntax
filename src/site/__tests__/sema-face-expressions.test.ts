// Every in-between frame of every expression change is a clean, outlined pixel shape for both eyes and the mouth
// (owner, 2026-12-08: "an eye turns into something like a small S, without an outline, broken. Mouth issues too").
import { describe, expect, it } from 'vitest'
import { SEMA_EXPRESSIONS } from '../sema/bloub'
import { eyeSprite, lashCells, mouthLine, openMouth } from '../sema/pixel/renderer'
import { faceFaults, faceShapeFault, runScene, SITE_SIZES, keep } from './sema-face-check'

const ids = SEMA_EXPRESSIONS.map(e => e.id)

describe('the checker', () => {
  const grid = (cells: [number, number][], colour = '#000') => { const g = { w: 20, cells: new Array<string | null>(400).fill(null) }; for (const [x, y] of cells) g.cells[y * 20 + x] = colour; return g }
  it('catches an S, a Z and a broken outline', () => {
    const z: [number, number][] = [[2, 2], [3, 2], [3, 3], [3, 4], [4, 4], [3, 5], [4, 5], [4, 6], [5, 6]]
    expect(faceShapeFault(z, grid(z), '#000')).not.toBeNull()
    const s: [number, number][] = [[2, 3], [3, 2], [4, 2], [5, 3], [6, 4], [7, 4], [8, 3]]
    expect(faceShapeFault(s, grid(s), '#000', 'mouth')).not.toBeNull()
    const block = eyeSprite(4, 5).cells.map(([x, y]) => [x + 2, y + 2] as [number, number])
    const g = grid(block)
    g.cells[2 * 20 + 3] = '#fff'
    expect(faceShapeFault(block, g, '#000')).toMatch(/outline/)
  })
  it('passes the shapes the renderer draws', () => {
    for (let w = 2; w <= 9; w++) for (let h = 2; h <= 11; h++) for (const tilt of [-.6, -.3, 0, .3, .6]) {
      const c = eyeSprite(w, h, tilt).cells.map(([x, y]) => [x + 2, y + 2] as [number, number])
      expect(faceShapeFault(c, grid(c), '#000'), `${w}x${h} tilt ${tilt}`).toBeNull()
    }
    for (const half of [1.2, 2, 2.6, 3.4, 4.6]) for (const happy of [true, false]) {
      const c = lashCells(9.3, 8.6, half, happy)
      expect(faceShapeFault(c, grid(c), '#000'), `lash ${half} ${happy}`).toBeNull()
    }
    const smile = Array.from({ length: 9 }, (_, i) => ({ x: 4 + i, y: 8 + .08 * (i - 4) ** 2 + .1 * i }))
    expect(faceShapeFault(mouthLine(smile), grid(mouthLine(smile)), '#000', 'mouth')).toBeNull()
    for (let w = 3; w <= 12; w++) for (let h = 3; h <= 9; h++) for (const smiling of [true, false]) {
      const open = openMouth(w, h, smiling).map(([x, y]) => [x + 2, y + 2] as [number, number])
      expect(faceShapeFault(open, grid(open), '#000', 'mouth'), `open mouth ${w}x${h} ${smiling}`).toBeNull()
    }
  })
})

SITE_SIZES.filter(s => s.size === 42 || s.size === 88 || s.size === 168).forEach((site, s) => {
  describe(`${site.name} Sema (${site.size} px ${site.variant})`, () => {
    it('keeps a clean face through every change between two expressions', () => {
      const faults: string[] = []
      // Quick sweep: each ordered pair of expressions runs at one of the three sites, so all pairs are covered.
      ids.forEach((from, a) => ids.forEach((to, b) => {
        if (from === to || !keep(3, a, b, s)) return
        runScene({ size: site.size, variant: site.variant, from, to, frames: 22 }, ({ i, art, renderer }) => {
          for (const f of faceFaults(art, renderer)) faults.push(`${from} > ${to}, frame ${i}: ${f}`)
        })
      }))
      expect(faults.slice(0, 8)).toEqual([])
    }, 240000)
  })
})
