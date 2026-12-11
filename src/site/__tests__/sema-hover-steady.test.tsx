// Home's Sema with the pointer on it (S11, owner 2026-12-09): "moving the cursor around on Sema makes it jitter and redraw:
// the mouth can switch between one line and two lines of pixels, the cheek dots jitter even though the eyes don't move."
// With the pointer resting on Sema, Home turns it curious and lets it follow a little. These tests drive the real PixelSema
// frame by frame, read the head canvas back, and split the face into eyes, mouth and cheeks:
// - circling on Sema, the eyes follow a little (in-between steps, never back and forth), and the mouth and cheeks do not
//   change at all outside blinks;
// - a hand resting on the mouse (a few pixels of shake) changes no face pixel at all outside blinks.
// `npm test` runs a rotating share of heads (keep() in sema-face-check.ts); `npm run test:full` runs all.
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { liveliness } from '../sema/bloub/face'
import { PixelSema } from '../sema/pixel/PixelSema'
import { LitRenderer } from '../sema/pixel/renderer'
import { SKINS } from '../sema/pixel/shade'
import { ALL_SHAPES, keep } from './sema-face-check'

const FRAME_MS = 1000 / 60
const skin = SKINS.blueberry!
const DARK = new Set([skin.eye, skin.iris, skin.inside, skin.tongue].map(hex => hex.toLowerCase()))
const CHEEK = new Set(skin.blush.map(hex => hex.toLowerCase()))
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

interface Face { eyes: string; mouth: string; cheeks: string; mouthRows: number }

/** The face as drawn on the head canvas, in device pixels: eyes, mouth (the lowest dark piece) and cheeks, by position. */
function faceOf(host: HTMLElement): Face {
  const canvases = host.querySelectorAll('canvas')
  const img = images.get(canvases[canvases.length - 1] as HTMLCanvasElement)
  if (!img) return { eyes: '', mouth: '', cheeks: '', mouthRows: 0 }
  const dark = new Set<number>(), cheeks: number[] = []
  for (let i = 0; i < img.width * img.height; i++) {
    const o = i * 4
    if (img.data[o + 3]! <= 200) continue
    const c = toHex(img.data[o]!, img.data[o + 1]!, img.data[o + 2]!)
    if (DARK.has(c)) dark.add(i); else if (CHEEK.has(c)) cheeks.push(i)
  }
  const W = img.width, seen = new Set<number>(), pieces: number[][] = []
  for (const start of dark) {
    if (seen.has(start)) continue
    const piece: number[] = [], stack = [start]
    seen.add(start)
    while (stack.length) {
      const k = stack.pop()!
      piece.push(k)
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const n = k + j * W + i
        if (dark.has(n) && !seen.has(n)) { seen.add(n); stack.push(n) }
      }
    }
    pieces.push(piece)
  }
  pieces.sort((a, b) => Math.max(...a) - Math.max(...b))
  const mouth = pieces.length >= 3 ? pieces.pop()! : []
  return {
    eyes: pieces.flat().sort((a, b) => a - b).join(','),
    mouth: mouth.sort((a, b) => a - b).join(','),
    cheeks: cheeks.join(','),
    mouthRows: new Set(mouth.map(k => Math.floor(k / W))).size,
  }
}

/** Runs PixelSema as Home has it while hovered, moving the pointer along `path` before each frame. */
function run(props: Parameters<typeof PixelSema>[0], frames: number, path: (i: number, centre: { x: number; y: number }, w: number) => { x: number; y: number }, frameMs = FRAME_MS, hoverAfter?: number) {
  const { container, rerender } = render(<PixelSema skin="blueberry" decorative={true} {...props} />)
  const host = container.querySelector('.sx-pixel-sema') as HTMLElement
  const w = parseFloat(host.style.width), h = parseFloat(host.style.height)
  const centre = { x: HOST.left + w / 2, y: HOST.top + h * 0.37 }
  const faces: Face[] = []
  for (let i = 0; i < frames; i++) {
    if (i === hoverAfter) rerender(<PixelSema skin="blueberry" decorative={true} {...props} expression="curious" lookAt={null} />)
    const p = path(i, centre, w)
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: p.x, clientY: p.y }))
    now += frameMs
    const due = queue
    queue = []
    act(() => { for (const cb of due) cb(now) })
    faces.push(faceOf(host))
  }
  cleanup()
  return { faces, w }
}

function nearBlink(i: number) {
  for (let k = -3; k <= 3; k++) {
    const t = 0.001 + (i + k) / 60
    if (t >= 0 && liveliness(t, { wander: 0 }).lid < 0.999) return true
  }
  return false
}

const SETTLE = 60
const FRAMES = 300
const HOME = [{ name: 'Home', size: 88 }, { name: 'Home on a phone', size: 64 }]

function changes(faces: Face[], part: keyof Face) {
  const out: number[] = []
  for (let i = SETTLE; i < faces.length; i++) if (faces[i]![part] !== faces[i - 1]![part] && !nearBlink(i)) out.push(i)
  return out
}

describe('Home Sema with the pointer on it (S11)', () => {
  it.each([60, 120, 144])('draws on every frame at %i Hz', hz => {
    const draw = vi.spyOn(LitRenderer.prototype, 'draw')
    run({ size: 88, expression: 'curious', followCursor: true }, hz, (_, centre) => centre, 1000 / hz)
    expect(draw).toHaveBeenCalledTimes(hz + 1) // Mount paints once before the first animation frame.
  })

  it('settles the mouth and cheeks on hover before the pointer starts circling', () => {
    const circleAt = 112
    const { faces } = run({ size: 88, expression: 'attentive', followCursor: true, lookAt: { x: 0.22, y: 0.28 } }, 360,
      (i, centre, w) => {
        const angle = (i - circleAt) / 60 * Math.PI
        const radius = i < circleAt ? 0 : w * 0.22
        return { x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) }
      }, FRAME_MS, 58)
    const duringCircle = faces.slice(circleAt)
    expect(new Set(duringCircle.map(face => face.mouth)).size).toBe(1)
    expect(new Set(duringCircle.map(face => face.cheeks)).size).toBe(1)
  })

  for (const [siteIndex, site] of HOME.entries()) {
    it(`${site.name}: circling on Sema moves the eyes a little and never the mouth or cheeks`, () => {
      const bad: string[] = []
      let followed = 0
      for (const [shapeIndex, shape] of ALL_SHAPES.entries()) {
        if (shape !== 'jenson' && !keep(3, siteIndex, shapeIndex)) continue
        // Home while hovered: curious, following, no look target. The pointer circles on Sema's head.
        const { faces } = run({ size: site.size, shape, expression: 'curious', followCursor: true, lookAt: null }, FRAMES,
          (i, c, w) => ({ x: c.x + w * 0.22 * Math.cos(i / 60 * Math.PI), y: c.y + w * 0.22 * Math.sin(i / 60 * Math.PI) }))
        for (const part of ['mouth', 'cheeks'] as const) {
          const moved = changes(faces, part)
          if (moved.length) bad.push(`${shape}: the ${part} changed at frames ${moved.slice(0, 6).join(' ')}`)
        }
        const rows = new Set(faces.slice(SETTLE).map(f => f.mouthRows))
        if (rows.size > 1) bad.push(`${shape}: the mouth switched between ${[...rows].join(' and ')} rows`)
        if (new Set(faces.slice(SETTLE).map(f => f.eyes)).size > 1) followed++
        // The eyes never go back to the pixels they just left (no flicker).
        const left = new Map<string, number>()
        for (let i = SETTLE; i < faces.length; i++) {
          if (faces[i]!.eyes === faces[i - 1]!.eyes) continue
          left.set(faces[i - 1]!.eyes, i)
          const at = left.get(faces[i]!.eyes)
          if (!nearBlink(i) && at !== undefined && i - at < 18) bad.push(`${shape}: the eyes flicked back at frame ${i}`)
        }
      }
      expect(bad).toEqual([])
      // and it does follow a little
      expect(followed).toBeGreaterThan(0)
    }, 120_000)
  }

  it('a hand resting on the mouse (a few pixels of shake) changes no face pixel outside blinks', () => {
    const bad: string[] = []
    for (const site of HOME) for (const [shapeIndex, shape] of ALL_SHAPES.entries()) {
      if (!keep(3, shapeIndex, site.size)) continue
      const { faces } = run({ size: site.size, shape, expression: 'curious', followCursor: true, lookAt: null }, FRAMES,
        (i, c) => ({ x: c.x + 14 + Math.sin(i * 1.7) * 3 + (i % 5) - 2, y: c.y + 6 + Math.cos(i * 1.3) * 3 }))
      for (const part of ['eyes', 'mouth', 'cheeks'] as const) {
        const moved = changes(faces, part)
        if (moved.length) bad.push(`${site.size} ${shape}: the ${part} changed at frames ${moved.slice(0, 6).join(' ')}`)
      }
    }
    expect(bad).toEqual([])
  }, 120_000)
})
