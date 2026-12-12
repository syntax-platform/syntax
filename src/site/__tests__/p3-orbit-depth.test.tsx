import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  createRingCells,
  decaySpin,
  imagePixels,
  rasterRings,
  releaseVelocity,
  SPIN_FRICTION_SEC,
  SPIN_KEY_IMPULSE,
  SPIN_MAX_EXTRA,
} from '../profile/ProfileOrbit'
import { orbitLayout, projectRingPoint, ringBasis, RING_RATIO } from '../profile/orbitGeometry'
import {
  depthHaze,
  hazeColor,
  orbitSurface,
  orbitSurfaceTone,
  planetLight,
  renderOrbitPlanet,
} from '../profile/orbitPlanetArt'
import { buildPlanetPalette } from '../ui/planet/palette'
import { resetAccountStoreForTest } from '../account'
import { isDemoActive, leaveDemo, resetAccountStateForTest, setAccountChannel, startDemo } from '../account/accountState'
import { SiteApp } from './site-app-warm'

/** Round 2 of the Profile rebuild (owner and orchestrator, 2026-12-09). */

describe('orbit depth: rings seen from a little above', () => {
  it('reads ring pixels when the browser returns a view of a larger block', () => {
    const backing = new ArrayBuffer(101)
    const data = new Uint8ClampedArray(backing, 4, 16)
    data.set([9, 8, 7, 6])
    expect(() => new Uint32Array(data.buffer)).toThrow(/multiple of 4/)
    const pixels = imagePixels(data)
    expect(pixels).toHaveLength(4)
    expect(pixels[0]! & 0xff).toBe(9)
  })

  it('every ring keeps a near half in front of the centre and a far half behind, at any moment', () => {
    for (const ring of [0, 1, 2] as const) {
      for (const t of [0, 7, 19, 41]) {
        const basis = ringBasis(ring, t)
        let front = 0
        let back = 0
        for (let i = 0; i < 64; i += 1) {
          const p = projectRingPoint(basis, 100 * RING_RATIO[ring], (i / 64) * Math.PI * 2, 100)
          if (p.behind) back += 1
          else front += 1
        }
        expect(front).toBeGreaterThan(20)
        expect(back).toBeGreaterThan(20)
      }
    }
  })

  it('the near side of a ring is lower on screen and larger than its far side (perspective)', () => {
    const basis = ringBasis(2, 0)
    let near = projectRingPoint(basis, 100, 0, 100)
    let far = near
    for (let i = 0; i < 128; i += 1) {
      const p = projectRingPoint(basis, 100, (i / 128) * Math.PI * 2, 100)
      if (p.zNorm > near.zNorm) near = p
      if (p.zNorm < far.zNorm) far = p
    }
    expect(near.y).toBeGreaterThan(far.y)
    expect(near.depthScale).toBeGreaterThan(1)
    expect(far.depthScale).toBeLessThan(1)
  })

  it('the stage is a wide band centred on the avatar row, taller below where the near side swings', () => {
    const layout = orbitLayout({ ringsSize: 600, planetMax: 72, clearance: 8, ringRatio: RING_RATIO })
    expect(layout.stageW).toBeGreaterThan(layout.stageH * 1.25)
    expect(layout.centerY).toBeGreaterThan(0)
    expect(layout.centerY).toBeLessThan(layout.stageH)
  })
})

describe('ring lines: strong in front, faint behind, hidden behind nearer planets', () => {
  const GRID = 160
  const OUTER = 60
  const s = Math.sqrt(0.5)
  const tipped = { u: [1, 0, 0], v: [0, s, s] }
  const away = { u: [0, 0, 0], v: [0, 0, 0] }

  function nearCell(cells: ReturnType<typeof createRingCells>) {
    let best = -1
    for (let k = 0; k < cells.alpha.length; k += 1) {
      if (cells.alpha[k]! > 0 && (best < 0 || cells.z[k]! > cells.z[best]!)) best = k
    }
    return best
  }

  it('a planet nearer than the ring erases the ring cells it covers; a farther one does not', () => {
    const open = createRingCells(GRID)
    rasterRings(open, GRID, OUTER, [tipped, away, away], 0.1, 0.5)
    const k = nearCell(open)
    expect(k).toBeGreaterThanOrEqual(0)
    const gx = k % GRID
    const gy = Math.floor(k / GRID)
    const ringZ = open.z[k]!

    const covered = createRingCells(GRID)
    rasterRings(covered, GRID, OUTER, [tipped, away, away], 0.1, 0.5, RING_RATIO, null, [
      { gx: gx + 0.5, gy: gy + 0.5, gr: 5, z: ringZ + 20, scale: 1 },
    ])
    expect(covered.alpha[k]).toBe(0)

    const behind = createRingCells(GRID)
    rasterRings(behind, GRID, OUTER, [tipped, away, away], 0.1, 0.5, RING_RATIO, null, [
      { gx: gx + 0.5, gy: gy + 0.5, gr: 5, z: ringZ - 40, scale: 1 },
    ])
    expect(behind.alpha[k]).toBeGreaterThan(0)
  })
})

describe('3D planets: light from the centre, a turning surface, depth haze', () => {
  it('the light follows the planet: left of the centre it is lit from the right, and the other way round', () => {
    const left = planetLight([-100, 0, 0])
    const right = planetLight([100, 0, 0])
    expect(left[0]).toBeGreaterThan(0)
    expect(right[0]).toBeLessThan(0)
  })

  it('the night side is darker than the day side, and features still show on both', () => {
    const L: [number, number, number] = [1, 0, 0]
    expect(orbitSurfaceTone([1, 0, 0], L, 0)).toBeGreaterThan(orbitSurfaceTone([-1, 0, 0], L, 0))
    expect(orbitSurfaceTone([-1, 0, 0], L, 1)).toBeGreaterThan(orbitSurfaceTone([-1, 0, 0], L, 0))
  })

  it('surfaces have features, and turning the planet moves them across the disc', () => {
    const surface = orbitSurface(7)
    expect(Array.from(surface).some(v => v !== 0)).toBe(true)
    const palette = buildPlanetPalette(
      { light: '#c7d7ff', mid: '#7b9cf5', dark: '#2f4fb8', rim: '#e6eeff' },
      'blue',
      false,
      false,
      null,
    )
    const frame = { grid: 24, ring: false, palette, seed: 7, light: [0.6, -0.3, 0.74] as [number, number, number], ringPhaseSec: 0, initials: '' }
    const a = renderOrbitPlanet({ ...frame, spin: 0 }).cells.join('|')
    const b = renderOrbitPlanet({ ...frame, spin: 0.25 }).cells.join('|')
    expect(a).not.toBe(b)
  })

  it('far planets mix toward the page in whole twelfths; near ones stay as drawn', () => {
    expect(depthHaze(1)).toBe(0)
    expect(depthHaze(0)).toBeLessThanOrEqual(0.6)
    expect(depthHaze(0)).toBeGreaterThan(depthHaze(0.5))
    expect((depthHaze(0.37) * 12) % 1).toBeCloseTo(0, 5)
    expect(hazeColor('#000000', [255, 255, 255], 0.5, 0)).toBe(hazeColor('#000000', [255, 255, 255], 0.5, 0))
    expect(hazeColor('#ff0000', [255, 255, 255], 0, 0).toLowerCase()).toBe('#ff0000')
    expect(hazeColor('#000000', [255, 255, 255], 1, 0).toLowerCase()).toBe('#ffffff')
  })
})

describe('spinning rings: inertia with friction', () => {
  it('a flick slows back toward the base speed without stopping dead or snapping', () => {
    let extra = SPIN_MAX_EXTRA
    const seen: number[] = []
    for (let i = 0; i < 60; i += 1) {
      extra = decaySpin(extra, 0.1)
      seen.push(extra)
    }
    for (let i = 1; i < seen.length; i += 1) expect(seen[i]).toBeLessThanOrEqual(seen[i - 1]!)
    // After one friction time about 37% remains; after a few it is gone.
    expect(decaySpin(1, SPIN_FRICTION_SEC)).toBeCloseTo(Math.exp(-1), 3)
    expect(seen[seen.length - 1]).toBeLessThan(0.2)
    expect(decaySpin(0.0005, 0.016)).toBe(0)
  })

  it('release speed comes from the last 90 ms; a drag held still throws nothing', () => {
    const samples = [
      { t: 0, a: 0 },
      { t: 200, a: 0.1 },
      { t: 250, a: 0.3 },
      { t: 300, a: 0.5 },
    ]
    expect(releaseVelocity(samples, 300)).toBeCloseTo(4, 5)
    expect(releaseVelocity(samples, 500)).toBe(0)
    expect(releaseVelocity([{ t: 0, a: 0 }], 0)).toBe(0)
  })

  it('an arrow key gives a nudge that coasts, not a jump', () => {
    // One press coasts about SPIN_KEY_IMPULSE * friction radians (an eighth of a turn or so).
    const coast = SPIN_KEY_IMPULSE * SPIN_FRICTION_SEC
    expect(coast).toBeGreaterThan(0.6)
    expect(coast).toBeLessThan(2)
  })
})

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('min-width: 1024px') || query.includes('min-width: 1120px'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

describe('the identity piece and its main button', () => {
  beforeEach(() => {
    mockMatchMedia()
    localStorage.clear()
    sessionStorage.clear()
    window.scrollTo = vi.fn()
    resetAccountStoreForTest()
    resetAccountStateForTest()
    setAccountChannel('dev')
  })
  afterEach(() => {
    cleanup()
    if (isDemoActive()) leaveDemo('test')
    resetAccountStoreForTest()
    resetAccountStateForTest()
    vi.restoreAllMocks()
  })

  it('signed out: Sign Up and Sign In sit side by side at the top; Sign Up opens the sign-in dialog here', async () => {
    const loc = memoryLocation({ path: '/profile' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    const block = await screen.findByTestId('profile-sign-in-block')
    const up = screen.getByTestId('profile-sign-up')
    const inBtn = screen.getByTestId('profile-sign-in')
    expect(block.contains(up) && block.contains(inBtn)).toBe(true)
    expect(up.textContent).toContain('Sign Up')
    fireEvent.click(up)
    expect(screen.getByTestId('sign-in-window')).toBeTruthy()
  })

  it('in the demo: the status capsule says Demo Account and leads with Leave the Demo, which works', async () => {
    act(() => {
      startDemo('test')
    })
    const loc = memoryLocation({ path: '/profile' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    const capsule = await screen.findByTestId('profile-hero-actions')
    expect(screen.getByTestId('profile-status').textContent).toContain('Demo Account')
    const leave = screen.getByTestId('profile-leave-demo')
    expect(capsule.contains(leave)).toBe(true)
    // The capsule sits above the name.
    const name = screen.getByTestId('profile-display-name')
    expect(capsule.compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // The stat line uses Title Case labels.
    const stats = screen.getByTestId('profile-id-stats')
    expect(stats.textContent).toMatch(/Lessons/)
    expect(stats.textContent).toMatch(/Days in a Row/)
    act(() => {
      fireEvent.click(leave)
    })
    expect(isDemoActive()).toBe(false)
  })
})
