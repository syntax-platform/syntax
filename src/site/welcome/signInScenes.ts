import { buildPixelPalette, mixRgb, type RGB } from '../pixelCards/palette'
import { bayer, clamp, PixelStage } from '../pixelCards/stage'

/**
 * The pictures beside the sign-in form (plan/design/sign-in-art.md). Each is a small world drawn in pixels at any size,
 * one art pixel to every ART_PX CSS pixels: a star thrown over hills to a flag, a ringed planet with its moons, and a
 * boat on a sine wave at sunset. Each has a light and a dark version.
 */

export type SignInSceneId = 'throw' | 'orbit' | 'waves'

/** CSS pixels to one art pixel. */
export const ART_PX = 4

export interface SignInScene {
  id: SignInSceneId
  title: string
  line: string
}

export const SIGN_IN_SCENES: readonly SignInScene[] = [
  { id: 'throw', title: 'Learn by Doing', line: 'Throw it, watch where it lands, and find out why.' },
  { id: 'orbit', title: 'Touch the Idea', line: 'Pull a planet and feel the orbit change under your hand.' },
  { id: 'waves', title: 'Wrong Is Welcome', line: 'Get it wrong, and the lesson shows you exactly why.' },
]

const WHITE: RGB = [255, 255, 255]

/* --------------------------------------------------------------------------------------------------------------------
   Shared pieces of the worlds.
   ------------------------------------------------------------------------------------------------------------------ */

function hash(n: number): number {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return v - Math.floor(v)
}

/** Smooth value noise, 0 to 1, for clouds, rock and dust. */
function noise(x: number, y: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const h = (i: number, j: number) => hash(i * 57 + j * 131)
  const a = h(xi, yi) + (h(xi + 1, yi) - h(xi, yi)) * u
  const b = h(xi, yi + 1) + (h(xi + 1, yi + 1) - h(xi, yi + 1)) * u
  return a + (b - a) * v
}

/** A sky from top to bottom through its colour stops, stepped with ordered dither so no two tones blend. */
function sky(s: PixelStage, y0: number, y1: number, stops: readonly RGB[]): void {
  const span = Math.max(1, y1 - y0)
  for (let y = Math.max(0, y0); y < Math.min(s.h, y1); y++) {
    const at = ((y - y0) / span) * (stops.length - 1)
    const i = Math.min(stops.length - 2, Math.floor(at))
    const f = at - i
    for (let x = 0; x < s.w; x++) s.setBgPixel(x, y, f > bayer(x, y) ? stops[i + 1]! : stops[i]!)
  }
}

function stars(s: PixelStage, t: number, count: number, maxY: number, color: RGB, shows?: (x: number, y: number) => boolean): void {
  for (let i = 0; i < count; i++) {
    const x = Math.floor(hash(i + 1) * s.w)
    const y = Math.floor(hash(i + 101) * maxY)
    if (shows && !shows(x, y)) continue
    const glow = 0.5 + 0.5 * Math.sin(t * (1 + hash(i + 7) * 2) + i)
    if (glow < 0.2) continue
    s.blendBgPixel(x, y, color, 0.35 + glow * 0.6)
    if (hash(i + 33) > 0.88 && glow > 0.75) {
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) s.blendBgPixel(x + dx, y + dy, color, 0.35)
    }
  }
}

/** A soft cloud: a lit top and a shaded foot, its edge broken by dither. */
function cloud(s: PixelStage, cx: number, cy: number, size: number, lit: RGB, shade: RGB, alpha = 1): void {
  for (let y = Math.floor(cy - size); y <= cy + size * 0.5; y++) {
    for (let x = Math.floor(cx - size * 2.2); x <= cx + size * 2.2; x++) {
      const dx = (x - cx) / (size * 2.2)
      const dy = (y - cy) / size
      const puff = 1 - dx * dx - dy * dy * (dy < 0 ? 1 : 3) + (noise(x * 0.25, y * 0.25) - 0.5) * 0.5
      if (puff <= 0 || puff * 4 < bayer(x, y)) continue
      s.blendBgPixel(x, y, y > cy + size * 0.05 ? shade : lit, alpha)
    }
  }
}

/** The line the top of a hill follows. */
const hillTop = (base: number, amp: number, freq: number, seed: number) => (x: number) =>
  base + Math.sin(x * freq + seed) * amp + Math.sin(x * freq * 2.3 + seed * 2) * amp * 0.35

/** Rolling ground across the picture, filled below with `fill` and a one pixel lit lip on top. */
function hills(s: PixelStage, base: number, amp: number, freq: number, seed: number, fill: RGB, lip: RGB | null): void {
  const top = hillTop(base, amp, freq, seed)
  for (let x = 0; x < s.w; x++) {
    const y0 = Math.round(top(x))
    for (let y = Math.max(0, y0); y < s.h; y++) s.setBgPixel(x, y, fill)
    if (lip) s.setBgPixel(x, y0, lip)
  }
}

/** A pixel star of five points, turning. */
function goldStar(s: PixelStage, cx: number, cy: number, r: number, turn: number, gold: readonly RGB[], z: number): void {
  const wedge = (Math.PI * 2) / 5
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) {
    for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const dx = x - cx
      const dy = y - cy
      const a = (((Math.atan2(dy, dx) - turn) % wedge) + wedge) % wedge
      const reach = r * (0.48 + 0.52 * Math.pow(Math.abs(Math.cos(a - wedge / 2)), 7))
      if (Math.hypot(dx, dy) > reach) continue
      const tone = dx + dy < -r * 0.3 ? 4 : dx + dy < r * 0.4 ? 3 : 2
      s.plot3D(x, y, z, gold[tone]!, 6, 3)
    }
  }
}

/* --------------------------------------------------------------------------------------------------------------------
   1. Throw. A star leaves a grassy knoll at dusk (or on a bright afternoon). A dashed guess arcs over graph paper sky
   to a flag on the far hill; the star flies the real path, lands and sparkles. Then another.
   ------------------------------------------------------------------------------------------------------------------ */
/** Reusable scratch buffer for SignInArt's outline pass (avoids 81,000 array allocations per frame). */
let signInOutlineBuf = new Int32Array(16384)
/** Everything in a picture that never moves, drawn once for each size and theme. */
interface Still {
  pixels: Uint8ClampedArray
  depth: Float32Array
  mask: Uint8Array
  shade: Uint8Array
}
const stills = new Map<string, Still>()

/** Lays down the still part of a picture, drawing it only the first time it is asked for. */
function layStill(key: string, s: PixelStage, build: () => void): void {
  const size = `${key}:${s.w}x${s.h}`
  let still = stills.get(size)
  if (!still) {
    s.clear()
    build()
    still = { pixels: s.pixels.slice(), depth: s.depth.slice(), mask: s.mask.slice(), shade: s.shade.slice() }
    if (stills.size > 12) stills.clear()
    stills.set(size, still)
    return
  }
  s.pixels.set(still.pixels)
  s.depth.set(still.depth)
  s.mask.set(still.mask)
  s.shade.set(still.shade)
}

function drawThrow(s: PixelStage, t: number, dark: boolean): void {
  const pal = buildPixelPalette('violet', dark)
  const { w, h } = s
  const horizon = Math.round(h * 0.6)
  const kx = w * 0.24
  const seat = Math.round(h * 0.69)
  const knoll = (x: number) => seat + Math.pow(Math.abs(x - kx) / (w * 0.3), 2) * 30
  const x1 = Math.round(w * 0.84)
  const nearHill = [horizon + 8, 5, 0.06, 4.2] as const
  const y1 = Math.round(hillTop(...nearHill)(x1)) - 1
  const x0 = kx
  const y0 = seat - 3
  const peak = h * 0.32
  const at = (u: number) => ({ x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u - 3 * peak * u * (1 - u) })

  // The knoll the star leaves from, nearest of all, rising on the left.
  const grass: RGB = dark ? [26, 20, 58] : [56, 124, 104]
  const grassShade = mixRgb(grass, [0, 0, 0], 0.25)
  const lip: RGB = dark ? [110, 82, 190] : [168, 226, 160]
  const blade: RGB = dark ? [92, 70, 172] : [128, 200, 140]
  const drawKnoll = (from: number, to: number) => {
    for (let x = Math.max(0, Math.floor(from)); x < Math.min(w, to); x++) {
      const top = Math.round(knoll(x))
      for (let y = top; y < h; y++) s.plot3D(x, y, 60, y - top > 10 && (y - top) / 40 > bayer(x, y) ? grassShade : grass, 1, 8)
      s.plot3D(x, top, 60, lip, 5, 8)
    }
  }

  const farHill = [horizon - 4, 5, 0.05, 1.3] as const
  const moon = { x: w * 0.8, y: h * 0.15, r: w * 0.07 }
  layStill(dark ? 'throw-d' : 'throw-l', s, () => {
    sky(s, 0, horizon + 8, dark
      ? [[14, 12, 42], [26, 20, 72], [52, 32, 108], [112, 54, 126], [214, 98, 112]]
      : [[66, 116, 226], [98, 150, 242], [150, 188, 250], [218, 210, 240], [255, 204, 168]])
    const [grid, faint]: [RGB, number] = dark ? [[150, 140, 255], 0.08] : [WHITE, 0.14]
    for (let y = 4; y < horizon; y += 10) for (let x = 0; x < w; x += 2) s.blendBgPixel(x, y, grid, faint)
    for (let x = 4; x < w; x += 10) for (let y = 0; y < horizon; y += 2) s.blendBgPixel(x, y, grid, faint)
    if (dark) {
      s.drawGlow(moon.x, moon.y, w * 0.2, [120, 110, 220], 0.5)
      s.drawSphere3D(moon.x, moon.y, 0, moon.r, pal.ivory, { glossy: false, rimColor: WHITE })
      outline(s, dark)
    } else {
      s.drawGlow(w * 0.8, h * 0.14, w * 0.26, [255, 236, 170], 0.7)
      s.drawSphere3D(w * 0.8, h * 0.14, 0, w * 0.065, pal.gold, { glossy: false })
    }
    // The sun and moon are the sky's: nothing passes behind them.
    s.clear()
    hills(s, ...farHill, dark ? [58, 38, 104] : [150, 176, 226], null)
    hills(s, ...nearHill, dark ? [40, 28, 82] : [96, 164, 150], dark ? [84, 62, 150] : [150, 210, 170])
    drawKnoll(0, w)
  })

  if (dark) {
    const inSky = (x: number, y: number) => y < Math.round(hillTop(...farHill)(x)) && Math.hypot(x - moon.x, y - moon.y) > moon.r + 2
    stars(s, t, 80, horizon - 10, [255, 246, 220], inSky)
  } else {
    cloud(s, ((t * 1.6) % (w + 60)) - 30, h * 0.3, 6, WHITE, [222, 226, 250])
    cloud(s, ((t + w * 0.6) % (w + 60)) - 30, h * 0.1, 4, WHITE, [222, 226, 250], 0.9)
  }

  for (let y = y1 - 13; y <= y1; y++) s.plot3D(x1, y, 10, pal.ivory[2], 4, 2)
  const flap = Math.round(Math.sin(t * 3))
  for (let y = 0; y < 5; y++) for (let x = 1; x <= 6 - y + (y === 2 ? flap : 0); x++) s.plot3D(x1 + x, y1 - 13 + y, 10, pal.accent[y < 2 ? 3 : 2], 5, 2)

  for (let u = 0; u <= 1; u += 0.011) {
    const p = at(u)
    if (Math.floor(u / 0.011) % 4 < 2) s.blendBgPixel(p.x, p.y, WHITE, dark ? 0.5 : 0.75)
  }

  const cycle = 4
  const local = t % cycle
  const windUp = 0.35
  const flight = 2.3
  const u = clamp((local - windUp) / flight)
  const landed = local >= windUp + flight
  for (let k = 0; k < u; k += 0.03) {
    const p = at(k)
    const fade = 1 - (u - k) * 1.2
    if (fade > 0) s.blendBgPixel(p.x, p.y, pal.gold[3], fade, true)
  }
  const star = local < windUp ? { x: x0 - 4, y: y0 + 6 } : at(u)
  if (!landed || local < cycle - 0.4) {
    s.drawGlow(star.x, star.y, 9, pal.gold[3], 0.6)
    // Leaving, the star is behind the knoll, and so is its light.
    drawKnoll(star.x - 10, star.x + 11)
    goldStar(s, star.x, star.y, local < windUp ? 3 : 5, t * 3, pal.gold, 40)
  }
  if (landed) {
    const burst = (local - windUp - flight) / (cycle - windUp - flight)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const rr = 3 + burst * 10
      if (burst < 0.8) s.drawSparkle(x1 + Math.cos(a) * rr, y1 - 6 + Math.sin(a) * rr * 0.8, 1, pal.gold[4], pal.gold[2])
    }
  }

  // The knoll's grass sways.
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(hash(i + 300) * w)
    const y = Math.round(knoll(x))
    if (y > h - 2) continue
    const sway = Math.sin(t * 2 + i) > 0.6 ? 1 : 0
    s.plot3D(x + sway, y - 1, 61, blade, 5, 8)
    if (i % 3 === 0) s.plot3D(x + sway, y - 2, 61, blade, 5, 8)
    if (i % 7 === 0) s.plot3D(x + sway, y - 3, 61, dark ? [255, 220, 120] : [255, 240, 140], 6, 8)
  }

  for (let i = 0; i < 9; i++) {
    const fx = (hash(i + 40) * w + Math.sin(t * 0.5 + i) * 6 + w) % w
    const fy = horizon + hash(i + 80) * (h - horizon) * 0.4 + Math.cos(t * 0.7 + i * 2) * 4
    const on = Math.sin(t * 1.7 + i * 1.3)
    if (on > 0) s.blendBgPixel(fx, fy, dark ? [220, 255, 150] : WHITE, 0.5 + on * 0.5)
  }

  outline(s, dark, { x: x1 - 2, y: y1 - 15, w: 12, h: 18 })
  outline(s, dark, { x: star.x - 8, y: star.y - 8, w: 17, h: 17 })
}

/* --------------------------------------------------------------------------------------------------------------------
   2. Orbit. A ringed planet with two moons on dotted paths that pass behind it and in front, many stars,
   a shooting star now and then, and a small far planet low on the left.
   ------------------------------------------------------------------------------------------------------------------ */
function drawOrbit(s: PixelStage, t: number, dark: boolean): void {
  const pal = buildPixelPalette('indigo', dark)
  const { w, h } = s
  const cx = w * 0.62
  const cy = h * 0.36
  const r = w * 0.17
  layStill(dark ? 'orbit-d' : 'orbit-l', s, () => {
    sky(s, 0, h, dark
      ? [[6, 6, 20], [12, 10, 34], [22, 14, 52], [30, 16, 62], [16, 10, 40]]
      : [[44, 54, 150], [68, 76, 186], [104, 98, 210], [150, 120, 220], [118, 100, 206]])
  })

  stars(s, t, 120, h, [255, 250, 236])

  const shot = (t % 7) / 0.9
  if (shot < 1) {
    const sx = w * (0.15 + shot * 0.5)
    const sy = h * (0.06 + shot * 0.12)
    for (let k = 0; k < 14; k++) s.blendBgPixel(sx - k, sy - k * 0.24, WHITE, (1 - k / 14) * 0.9, true)
  }

  s.drawGlow(cx, cy, r * 1.9, dark ? [90, 100, 255] : WHITE, dark ? 0.35 : 0.3)
  s.drawSphere3D(cx, cy, 0, r, pal.ramp, { glossy: true, rimColor: pal.rim, bandSpin: t * 0.25, bandFreq: 6 })
  s.drawRing3D(cx, cy, 0, r * 1.35, r * 1.85, 0.3, -0.32, pal.gold)

  const teal: RGB[] = [[20, 80, 80], [30, 130, 120], [70, 200, 180], [150, 240, 220], [230, 255, 250]]
  const moons = [
    { R: r * 2.5, speed: 0.6, size: 4, ramp: pal.accent as readonly RGB[], tilt: -0.3, flat: 0.36, phase: 0 },
    { R: r * 1.6, speed: -0.9, size: 2.5, ramp: teal, tilt: 0.2, flat: 0.5, phase: 2 },
  ]
  for (const m of moons) {
    const ct = Math.cos(m.tilt)
    const st = Math.sin(m.tilt)
    const path = (a: number) => {
      const lx = Math.cos(a) * m.R
      const ly = Math.sin(a) * m.R * m.flat
      return { x: cx + lx * ct - ly * st, y: cy + lx * st + ly * ct, z: Math.sin(a) * m.R }
    }
    for (let i = 0; i < 100; i += 2) {
      const p = path((i / 100) * Math.PI * 2)
      if (p.z < 0 && Math.hypot(p.x - cx, p.y - cy) < r + 1) continue
      s.blendBgPixel(p.x, p.y, mixRgb(pal.ivory[2], pal.ramp[4], 0.3), 0.7)
    }
    const p = path(t * m.speed + m.phase)
    s.drawSphere3D(p.x, p.y, p.z + 2, m.size, m.ramp, { glossy: true })
  }

  // A small far planet low on the left, its own light on it.
  const far: RGB[] = dark ? [[40, 20, 50], [90, 40, 90], [160, 70, 130], [220, 120, 170], [255, 200, 220]] : [[90, 40, 90], [150, 70, 130], [210, 110, 170], [250, 170, 210], [255, 230, 240]]
  s.drawGlow(w * 0.22, h * 0.66, w * 0.12, far[3]!, 0.3)
  s.drawSphere3D(w * 0.22, h * 0.66, -40, w * 0.055, far, { glossy: true })
}

/* --------------------------------------------------------------------------------------------------------------------
   3. Waves. A little boat rides a sine wave at sunset (or under the moon). Its sail is up, its light is on
   the water, a dashed middle line runs under the wave like a graph, and the boat leans with the slope.
   ------------------------------------------------------------------------------------------------------------------ */
function drawWaves(s: PixelStage, t: number, dark: boolean): void {
  const pal = buildPixelPalette('sky', dark)
  const { w, h } = s
  const horizon = Math.round(h * 0.5)
  const sunX = w * 0.7
  const light: RGB = dark ? [236, 236, 255] : [255, 232, 160]
  const sunR = w * 0.11
  const sea: RGB[] = dark ? [[40, 46, 110], [26, 32, 86], [16, 20, 60], [10, 12, 40]] : [[110, 120, 210], [70, 96, 196], [40, 70, 170], [24, 46, 130]]
  const drawSun = () => {
    s.drawGlow(sunX, horizon, w * 0.32, dark ? [140, 140, 255] : [255, 210, 140], 0.7)
    for (let y = Math.floor(horizon - sunR); y < horizon; y++) {
      for (let x = Math.floor(sunX - sunR); x <= sunX + sunR; x++) {
        const d = Math.hypot(x - sunX, y - horizon) / sunR
        if (d > 1) continue
        const stripe = y > horizon - sunR * 0.5 && (horizon - y) % 4 === 0
        if (!stripe) s.setBgPixel(x, y, d < 0.8 ? light : mixRgb(light, dark ? [170, 170, 240] : [255, 160, 110], 0.6))
      }
    }
  }
  const drawSeaBase = () => {
    for (let y = horizon; y < h; y++) {
      const depth = (y - horizon) / (h - horizon)
      const at = depth * (sea.length - 1)
      const i = Math.min(sea.length - 2, Math.floor(at))
      const f = at - i
      const c0 = sea[i]!
      const c1 = sea[i + 1]!
      for (let x = 0; x < w; x++) s.setBgPixel(x, y, f > bayer(x, y) ? c1 : c0)
    }
  }
  if (dark) {
    layStill('waves-base-d', s, () => {
      sky(s, 0, horizon, [[10, 14, 40], [20, 26, 70], [40, 40, 104], [80, 64, 130], [150, 96, 150]])
    })
    stars(s, t, 60, horizon - 12, [255, 248, 228])
    drawSun()
    drawSeaBase()
  } else {
    layStill('waves-base-l', s, () => {
      sky(s, 0, horizon, [[90, 120, 220], [150, 150, 230], [236, 170, 190], [255, 186, 150], [255, 220, 150]])
      drawSun()
      drawSeaBase()
    })
  }
  cloud(s, ((t * 0.9) % (w + 80)) - 40, horizon - h * 0.16, 5, dark ? [70, 66, 130] : [255, 236, 236], dark ? [48, 44, 100] : [246, 190, 200])
  cloud(s, ((t * 0.6 + w * 0.5) % (w + 80)) - 40, horizon - h * 0.31, 4, dark ? [60, 58, 120] : [255, 244, 244], dark ? [42, 40, 92] : [240, 200, 220], 0.85)
  if (!dark) {
    for (let i = 0; i < 3; i++) {
      const gx = ((t * (3 + i) + i * 50) % (w + 20)) - 10
      const gy = h * (0.18 + i * 0.05) + Math.sin(t * 2 + i) * 2
      const up = Math.sin(t * 8 + i * 2) > 0 ? 1 : 0
      for (const [dx, dy] of [[-2, -up], [-1, 0], [1, 0], [2, -up]] as const) s.setBgPixel(gx + dx, gy + dy, [90, 70, 120])
      s.setBgPixel(gx, gy + 1, [90, 70, 120])
    }
  }

  const glintColor: RGB = dark ? [120, 130, 220] : [180, 200, 255]
  const invSeaH = 1 / (h - horizon)
  for (let y = horizon; y < h; y++) {
    const depth = (y - horizon) * invSeaH
    const freqX = 0.5 - depth * 0.3
    const phaseT = t * (1.5 + depth) + y * 1.7
    const glintThresh = 0.94 - depth * 0.08
    const sunBand = sunR * (0.5 + depth * 1.4)
    const sunPhase = y * 2.1 + t * 4
    const sunThresh = 0.55 - depth * 0.2
    for (let x = 0; x < w; x++) {
      if (Math.sin(x * freqX + phaseT) > glintThresh) s.blendBgPixel(x, y, glintColor, 0.5)
      if (((y + x) & 1) === 0 && Math.abs(x - sunX) < sunBand && Math.sin(x * 1.3 + sunPhase) > sunThresh) s.blendBgPixel(x, y, light, 0.85)
    }
  }

  // The near wave and the boat on it.
  const mid = Math.round(h * 0.7)
  const k = (Math.PI * 2) / (w * 0.6)
  const crest = (x: number) => mid - 4 * Math.sin(x * k - t * 1.6)
  const bx = w * 0.3
  const by = crest(bx)
  const slope = (crest(bx + 2) - crest(bx - 2)) / 4
  const lean = (i: number) => i * slope

  // Mast and sail, at the stern.
  const mastX = Math.round(bx - 12)
  for (let j = 0; j < 30; j++) s.plot3D(mastX, Math.round(by - 3 - j + lean(-12)), 20, [120, 70, 40], 2, 7)
  const sail: RGB[] = dark ? [[150, 150, 200], [200, 200, 240], [236, 236, 255]] : [[210, 200, 220], [246, 240, 236], [255, 255, 250]]
  const billow = Math.sin(t * 1.3) * 1.5
  for (let j = 0; j < 24; j++) {
    const reach = Math.round((24 - j) * 0.6 + Math.sin((j / 24) * Math.PI) * billow)
    for (let i = 1; i <= reach; i++) {
      const tone = i > reach - 2 ? 2 : i < 3 ? 0 : 1
      s.plot3D(mastX - i, Math.round(by - 6 - j + lean(-12 - i)), 20, j % 8 === 4 && i > 2 ? pal.accent[2] : sail[tone]!, tone * 2 + 2, 7)
    }
  }

  // The hull, leaning with the wave.
  const hull: RGB[] = dark ? [[56, 24, 26], [104, 48, 36], [160, 86, 52], [214, 140, 84]] : [[110, 44, 30], [176, 86, 44], [232, 140, 72], [255, 200, 130]]
  for (let j = 0; j < 9; j++) {
    const half = 22 - j * 1.4 - (j > 6 ? 2 : 0)
    for (let i = -Math.floor(half); i <= half; i++) {
      const y = Math.round(by - 5 + j + lean(i))
      const tone = j === 0 ? 3 : j === 2 ? -1 : j < 5 ? 2 : j < 7 ? 1 : 0
      s.plot3D(Math.round(bx + i), y, 50, tone < 0 ? pal.accent[2] : hull[tone]!, Math.max(0, tone) * 2, 7)
    }
  }
  // A round window on the side.
  s.plot3D(Math.round(bx + 10), Math.round(by - 1 + lean(10)), 51, pal.gold[3], 6, 7)

  // The wave in front of the hull's foot, with its foam and a dashed middle line.
  const deep: RGB = dark ? [8, 10, 34] : [20, 40, 120]
  const body: RGB = dark ? [22, 30, 88] : [44, 84, 190]
  for (let x = 0; x < w; x++) {
    const top = Math.round(crest(x)) + 2
    for (let y = top; y < h; y++) s.plot3D(x, y, 70, y - top < 3 ? body : (y - top) / 10 > bayer(x, y) ? deep : body, 2, 4)
    s.plot3D(x, top, 70, dark ? [170, 190, 255] : [230, 244, 255], 6, 4)
    if (Math.sin(x * k - t * 1.6) > 0.7) s.plot3D(x, top - 1, 70, dark ? [140, 160, 240] : WHITE, 6, 4)
    if (Math.floor(x / 3) % 2 === 0) s.blendBgPixel(x, mid + 9, WHITE, dark ? 0.18 : 0.3)
  }
}

const DRAW: Record<SignInSceneId, (s: PixelStage, t: number, dark: boolean) => void> = {
  throw: drawThrow,
  orbit: (s, t, dark) => (drawOrbit(s, t, dark), outline(s, dark)),
  waves: (s, t, dark) => (drawWaves(s, t, dark), outline(s, dark)),
}

/** The dark line round every object, or only those in `box` when nothing else has one. */
function outline(s: PixelStage, dark: boolean, box = { x: 0, y: 0, w: s.w, h: s.h }): void {
  const pal = buildPixelPalette('indigo', dark)
  const { w, h, mask, shade } = s
  let buf = signInOutlineBuf
  let count = 0
  const [left, right] = [Math.max(1, Math.floor(box.x)), Math.min(w - 1, Math.ceil(box.x + box.w))]
  const [top, bottom] = [Math.max(1, Math.floor(box.y)), Math.min(h - 1, Math.ceil(box.y + box.h))]
  for (let y = top; y < bottom; y++) {
    const row = y * w
    for (let x = left; x < right; x++) {
      const i = row + x
      if (mask[i] !== 0) continue
      let best = -1
      let m = mask[i - 1]!
      if (m !== 0 && m !== 4 && m !== 8 && shade[i - 1]! > best) best = shade[i - 1]!
      m = mask[i + 1]!
      if (m !== 0 && m !== 4 && m !== 8 && shade[i + 1]! > best) best = shade[i + 1]!
      m = mask[i - w]!
      if (m !== 0 && m !== 4 && m !== 8 && shade[i - w]! > best) best = shade[i - w]!
      m = mask[i + w]!
      if (m !== 0 && m !== 4 && m !== 8 && shade[i + w]! > best) best = shade[i + w]!
      if (best < 0) continue
      if (count + 2 > buf.length) {
        const grown = new Int32Array(buf.length * 2)
        grown.set(buf)
        buf = signInOutlineBuf = grown
      }
      buf[count++] = i
      buf[count++] = best
    }
  }
  const p = s.pixels
  const darkCol = pal.ramp[0]
  const midCol = pal.ramp[1]
  for (let k = 0; k < count; k += 2) {
    const o = buf[k]! * 4
    const c = buf[k + 1]! >= 5 ? midCol : darkCol
    p[o] = c[0]
    p[o + 1] = c[1]
    p[o + 2] = c[2]
    p[o + 3] = 255
  }
}

/** Draws one picture at one moment. */
export function renderSignInScene(s: PixelStage, id: SignInSceneId, t: number, dark: boolean): void {
  s.oy = 0
  DRAW[id](s, t, dark)
}
