// The eye glitch class (E1, 2026-12-09): the owner saw Sema's eyes flick back and forth while just moving the pointer
// around, with Sema not following. These tests drive the real PixelSema frame by frame with a scripted pointer and read
// the face back from the head canvas's pixels, at every size Sema appears and on every head:
// - not following, a wandering pointer gives no face pixel change at all outside the scheduled blinks;
// - following, the face never goes back to a face it just left (no back and forth).
// `npm test` runs a rotating quarter of the site and head pairs (keep() in sema-face-check.ts); `npm run test:full` runs all.
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { liveliness } from '../sema/bloub/face'
import { PixelSema } from '../sema/pixel/PixelSema'
import { SKINS } from '../sema/pixel/shade'
import { ALL_SHAPES, SITE_SIZES, keep } from './sema-face-check'

const FRAME_MS = 1000 / 60
const skin = SKINS.blueberry!
const FACE = new Set([skin.eye, skin.iris, skin.inside, skin.tongue].map(hex => hex.toLowerCase()))
const toHex = (r: number, g: number, b: number) => `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`

type Img = { width: number; height: number; data: Uint8ClampedArray }
const images = new WeakMap<HTMLCanvasElement, Img>()
let queue: FrameRequestCallback[] = []
let now = 0
const HOST = { left: 600, top: 300 }

beforeEach(() => {
  queue = []
  now = 1000
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { queue.push(cb); return queue.length })
  vi.stubGlobal('cancelAnimationFrame', () => {})
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    const canvas = this
    return {
      canvas,
      imageSmoothingEnabled: false,
      createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
      putImageData: (image: Img) => { images.set(canvas, { width: image.width, height: image.height, data: image.data.slice() }) },
      clearRect: () => {},
      isPointInPath: () => false,
      save: () => {}, restore: () => {}, beginPath: () => {}, moveTo: () => {}, lineTo: () => {}, quadraticCurveTo: () => {},
      closePath: () => {}, clip: () => {}, fill: () => {}, stroke: () => {}, fillRect: () => {}, drawImage: () => {},
      createLinearGradient: () => ({ addColorStop: () => {} }), setTransform: () => {}, scale: () => {}, translate: () => {},
    } as unknown as CanvasRenderingContext2D
  } as never)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const el = this as HTMLElement
    const w = parseFloat(el.style?.width || '0'), h = parseFloat(el.style?.height || '0')
    return { left: HOST.left, top: HOST.top, width: w, height: h, right: HOST.left + w, bottom: HOST.top + h, x: HOST.left, y: HOST.top, toJSON: () => ({}) } as DOMRect
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** The face as drawn: every eye and mouth pixel of the head canvas (white is left out, the body's highlight is white). */
function faceOf(host: HTMLElement): string {
  const canvases = host.querySelectorAll('canvas')
  const img = images.get(canvases[canvases.length - 1] as HTMLCanvasElement)
  if (!img) return ''
  const out: number[] = []
  for (let i = 0; i < img.width * img.height; i++) {
    const o = i * 4
    if (img.data[o + 3]! > 200 && FACE.has(toHex(img.data[o]!, img.data[o + 1]!, img.data[o + 2]!))) out.push(i)
  }
  return `${img.width}x${img.height}:${out.join(',')}`
}

/** Runs PixelSema for `frames` frames, moving the pointer along `path` before each, and returns the face per frame. */
function run(props: Parameters<typeof PixelSema>[0], frames: number, path: (i: number) => { x: number; y: number }) {
  const { container } = render(<PixelSema skin="blueberry" decorative={true} {...props} />)
  const host = container.querySelector('.sx-pixel-sema') as HTMLElement
  const faces: string[] = []
  for (let i = 0; i < frames; i++) {
    const p = path(i)
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: p.x, clientY: p.y }))
    now += FRAME_MS
    const due = queue
    queue = []
    act(() => { for (const cb of due) cb(now) })
    faces.push(faceOf(host))
  }
  cleanup()
  return faces
}

/** True near a scheduled blink: PixelSema's clock starts at a millisecond and then runs a frame per frame. */
function nearBlink(i: number) {
  for (let k = -3; k <= 3; k++) {
    const t = 0.001 + (i + k) / 60
    if (t >= 0 && liveliness(t, { wander: 0 }).lid < 0.999) return true
  }
  return false
}

/** A pointer that wanders all over the page with small jitter, never near Sema (which sits at 600, 300). */
const wanderAway = (i: number) => {
  const t = i / 60
  return { x: 1100 + 300 * Math.sin(t * 1.3) + Math.sin(t * 17) * 3, y: 450 + 400 * Math.sin(t * 0.9 + 1) + Math.cos(t * 13) * 3 }
}

/** A pointer that sweeps around Sema and then hovers near one spot with a small shake, as a hand does. */
const wanderNear = (i: number) => {
  const t = i / 60
  if (i < 120) return { x: 640 + 220 * Math.sin(t * 2.1), y: 340 + 160 * Math.sin(t * 1.4 + 0.5) }
  return { x: 700 + Math.sin(i * 1.7) * 4 + (i % 7) - 3, y: 360 + Math.cos(i * 1.3) * 4 }
}

const SETTLE = 30
/** wanderNear sweeps for 120 frames, then hovers; the follow check needs the hover phase to run long enough. */
const FRAMES = 200

function changesOutsideBlinks(faces: string[]) {
  const out: number[] = []
  for (let i = SETTLE; i < faces.length; i++) if (faces[i] !== faces[i - 1] && !nearBlink(i)) out.push(i)
  return out
}

function backAndForth(faces: string[], windowFrames = 18) {
  const out: number[] = []
  const left = new Map<string, number>()
  for (let i = SETTLE; i < faces.length; i++) {
    if (faces[i] === faces[i - 1]) continue
    left.set(faces[i - 1]!, i)
    if (nearBlink(i)) continue
    const at = left.get(faces[i]!)
    if (at !== undefined && i - at < windowFrames) out.push(i)
  }
  return out
}

// Not concurrent: run() drives shared timers and globals, and parallel cases starved each other of frames.
describe('Sema face never glitches with the pointer (E1)', () => {
  for (const [siteIndex, site] of SITE_SIZES.entries()) {
    it(`not following, a wandering pointer changes no face pixel outside blinks: ${site.name}, every head`, () => {
      const bad: string[] = []
      for (const [shapeIndex, shape] of ALL_SHAPES.entries()) {
        if (!keep(4, siteIndex, shapeIndex)) continue
        // As on Home: following is on, but a look target steers the eyes, so Sema is not following.
        const faces = run({ size: site.size, variant: site.variant, shape, followCursor: true, lookAt: { x: 0.22, y: 0.28 } }, FRAMES, wanderAway)
        expect(faces[FRAMES - 1]).not.toBe('')
        const changes = changesOutsideBlinks(faces)
        if (changes.length) bad.push(`${shape}: frames ${changes.join(' ')}`)
      }
      expect(bad).toEqual([])
    }, 120_000)
  }

  for (const [siteIndex, site] of SITE_SIZES.entries()) {
    it.runIf(keep(4, siteIndex))(
      `not following and no look target (as while a course loads), the face holds still outside blinks: ${site.name}`,
      () => {
        const faces = run({ size: site.size, variant: site.variant, followCursor: false }, FRAMES, wanderNear)
        expect(changesOutsideBlinks(faces)).toEqual([])
      },
      120_000,
    )
  }

  for (const [siteIndex, site] of SITE_SIZES.entries()) {
    it(`following, the face never goes back to a face it just left: ${site.name}, every head`, () => {
      const bad: string[] = []
      for (const [shapeIndex, shape] of ALL_SHAPES.entries()) {
        if (!keep(4, siteIndex, shapeIndex + 2)) continue
        const faces = run({ size: site.size, variant: site.variant, shape, followCursor: true }, FRAMES, wanderNear)
        const flips = backAndForth(faces)
        if (flips.length) bad.push(`${shape}: frames ${flips.join(' ')}`)
        // and it really follows: the eyes move with the pointer
        if (new Set(faces.slice(SETTLE)).size < 3) bad.push(`${shape}: did not follow`)
      }
      expect(bad).toEqual([])
    }, 120_000)
  }
})

