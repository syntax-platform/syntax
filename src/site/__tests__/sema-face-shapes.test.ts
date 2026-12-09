// Every head shape renders a correct face at every size Sema appears: at rest, glancing, changing expression and stretched
// (owner, 2026-12-08: "on the Jenson star the faces are super buggy ... every headpiece needs to be really well tested").
import { describe, expect, it } from 'vitest'
import { SEMA_EXPRESSIONS } from '../sema/bloub'
import { ALL_SHAPES, SITE_SIZES, faceFaults, faceOffBody, keep, runScene } from './sema-face-check'

const ids = SEMA_EXPRESSIONS.map(e => e.id)
const PULLS = [[60, 0], [-60, 0], [0, -60], [0, 60], [45, -45], [-42, 42]] as const

ALL_SHAPES.forEach((shape, h) => describe(`the ${shape} head`, () => {
  it('keeps two clean eyes and a clean mouth on the body while it glances and changes expression', () => {
    const faults: string[] = []
    // Quick sweep: each change runs at one site, rotating by head, so every site and change is drawn.
    SITE_SIZES.forEach((site, s) => ids.forEach((from, n) => {
      if (!keep(SITE_SIZES.length, s, n, h)) return
      const to = ids[(n + 1) % ids.length]!
      runScene({ size: site.size, variant: site.variant, shape, from, to, frames: 24, look: i => ({ yaw: 26 * Math.cos(i / 9), pitch: 18 * Math.sin(i / 7) }) }, ({ i, art, renderer }) => {
        const tag = `${site.name} ${from} > ${to}, frame ${i}`
        for (const f of faceFaults(art, renderer)) faults.push(`${tag}: ${f}`)
        if (renderer.faceParts.eyes.length !== 2) faults.push(`${tag}: ${renderer.faceParts.eyes.length} eyes`)
        if (faceOffBody(art, renderer).length) faults.push(`${tag}: the face sits on the outline`)
      })
    }))
    expect(faults.slice(0, 8)).toEqual([])
  }, 240000)

  it('keeps the face whole and inside the body while it is stretched', () => {
    const faults: string[] = []
    // Quick sweep: each pull runs at one site and one change, rotating by head.
    SITE_SIZES.forEach((site, s) => ([['surprised', 'scared'], ['neutral', 'happy']] as const).forEach(([from, to], m) => PULLS.forEach(([px, py], q) => {
      if (!keep(SITE_SIZES.length, s, m + q, h)) return
      const look = () => ({ yaw: Math.max(-22, Math.min(22, px / 44 * 20)), pitch: Math.max(-18, Math.min(18, -py / 44 * 16)) })
      const pull = (i: number) => { const k = Math.min(1, Math.max(0, (i - 30) / 16)); return { dx: px * k, dy: py * k } }
      runScene({ size: site.size, variant: site.variant, shape, from, to, frames: 18, look, pull }, ({ i, art, renderer }) => {
        const tag = `${site.name} ${from} > ${to} pulled ${px},${py}, frame ${i}`
        for (const f of faceFaults(art, renderer)) faults.push(`${tag}: ${f}`)
        if (renderer.faceParts.eyes.length !== 2) faults.push(`${tag}: ${renderer.faceParts.eyes.length} eyes`)
        if (faceOffBody(art, renderer).length) faults.push(`${tag}: the face sits on the outline`)
      })
    })))
    expect(faults.slice(0, 8)).toEqual([])
  }, 240000)
}))
