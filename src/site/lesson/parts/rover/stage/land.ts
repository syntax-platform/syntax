// The ground: a small ball of soft clay with craters, and the roads laid on it as one smooth ribbon. How far each place
// is from the nearest road is worked out once, and the picture card draws every edge from that, sharp at any size.
import {
  BufferAttribute, BufferGeometry, ClampToEdgeWrapping, Color, DataTexture, DataUtils, DodecahedronGeometry, Group, HalfFloatType, LinearFilter, Matrix4, Mesh, MeshStandardMaterial, OctahedronGeometry, Quaternion, RedFormat, Vector3, Vector4, type Material,
} from 'three'
import type { RoadMap, RoverPlace } from '@syntax-platform/course'
import { HALF } from '../path'
import type { Globe } from './globe'
import { joined, matte, tinted } from '../../stage3d/kit'

/** How round the corners of a road are. */
const CORNER = 0.15
const PAD = 0.33
export const RISE = 0.045

export interface Land { air: string; soil: string; deep: string; pale: string; road: string; curb: string; line: string; rock: string; gem: string }

const held = (at: number, low = 0, high = 1) => Math.min(high, Math.max(low, at))
const ease = (a: number, b: number, at: number) => { const t = held((at - a) / (b - a)); return t * t * (3 - 2 * t) }
/** Two distances as one, with a round corner where they meet. */
const meet = (a: number, b: number, k: number) => (a >= k || b >= k ? Math.min(a, b) : k - Math.sqrt((k - a) ** 2 + (k - b) ** 2))
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
/** The same for whole numbers, each worked out once: the ground asks for the same few thousand again and again. */
const WIDE = 512
const known = new Float64Array(WIDE * WIDE).fill(-1)
const dice = (i: number, j: number) => {
  const at = (j & (WIDE - 1)) * WIDE + (i & (WIDE - 1))
  return known[at]! < 0 ? (known[at] = hash(i, j)) : known[at]!
}
const noise = (x: number, y: number) => {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [u, v] = [ease(0, 1, x - i), ease(0, 1, y - j)]
  return (dice(i, j) * (1 - u) + dice(i + 1, j) * u) * (1 - v) + (dice(i, j + 1) * (1 - u) + dice(i + 1, j + 1) * u) * v
}

export async function landOf(map: RoadMap, goals: readonly RoverPlace[], globe: Globe, middle: readonly [number, number], reach: number, look: Land, breathe: () => Promise<void> | null, kept: readonly { x: number; y: number; r: number }[]) {
  // Math.hypot is many times slower than this, and it is asked a million times.
  const long = (a: number, b: number) => Math.sqrt(a * a + b * b)
  // Roads and places by the corner they begin at, as only those beside a place can be near it.
  const [LEFT, LOW, ROW] = [Math.min(...map.places.map(([x]) => x)) - 2, Math.min(...map.places.map(([, y]) => y)) - 2, 16]
  const [east, north, crossing] = [new Uint8Array(ROW * ROW), new Uint8Array(ROW * ROW), new Uint8Array(ROW * ROW)]
  const cell = (x: number, y: number) => (x < LEFT || y < LOW || x >= LEFT + ROW || y >= LOW + ROW ? 0 : (y - LOW) * ROW + x - LEFT)
  for (const [[ax, ay], [bx, by]] of map.roads) (ay === by ? east : north)[cell(Math.min(ax, bx), Math.min(ay, by))] = 1
  for (const [x, y] of map.places) crossing[cell(x, y)] = 1
  /** How far a place is outside the roads: less than nothing on them, and `FAR` where none is near. */
  const FAR = 0.79
  const off = (x: number, y: number) => {
    const away = long(x - middle[0], y - middle[1]) - reach
    if (away > 0.4) return away
    let [across, along, d] = [FAR, FAR, FAR]
    const [i, j] = [Math.floor(x), Math.floor(y)]
    // It ends flat in the middle of a crossing, and a disc there rounds the outside of a bend.
    const beside = (t: number, low: number, s: number) => { const past = Math.max(low - t, t - low - 1, 0); return past ? long(past, Math.max(s, 0)) : s }
    for (let a = 0; a < 2; a++) for (let b = -1; b < 2; b++) {
      if (east[cell(i + b, j + a)]) across = Math.min(across, beside(x, i + b, Math.abs(y - j - a) - HALF))
      if (north[cell(i + a, j + b)]) along = Math.min(along, beside(y, j + b, Math.abs(x - i - a) - HALF))
      if (b < 1 && crossing[cell(i + a, j - b)]) d = Math.min(d, long(x - i - a, y - j + b) - HALF)
    }
    d = Math.min(d, meet(across, along, CORNER))
    for (const [gx, gy] of goals) d = meet(d, long(x - gx, y - gy) - PAD, CORNER)
    return d
  }
  /** Nothing lies where something is built, and the ground is flat there. */
  const built = (x: number, y: number, more = 0) => kept.some(one => long(one.x - x, one.y - y) < one.r + more)
  const roll = seeded(11)
  const craters: { x: number; y: number; r: number }[] = []
  for (let tries = 0; tries < 900 && craters.length < 70; tries++) {
    const [a, l] = [roll() * Math.PI * 2, Math.sqrt(roll()) * globe.ball * 1.7]
    const [x, y, r] = [middle[0] + Math.sin(a) * l, middle[1] + Math.cos(a) * l, 0.05 + roll() ** 2.2 * 0.42]
    if (off(x, y) < r * 1.2 + 0.03 || built(x, y, r * 1.4) || craters.some(c => Math.hypot(c.x - x, c.y - y) < (c.r + r) * 1.25)) continue
    craters.push({ x, y, r })
  }
  // Which craters reach into each square of the map.
  const dug = new Map<number, typeof craters>()
  const square = (x: number, y: number) => Math.floor(y) * 1000 + Math.floor(x)
  for (const one of craters) {
    const edge = one.r * 1.5
    for (let y = Math.floor(one.y - edge); y <= one.y + edge; y++) for (let x = Math.floor(one.x - edge); x <= one.x + edge; x++) dug.set(square(x, y), [...(dug.get(square(x, y)) ?? []), one])
  }
  /** A larger world has larger hills. */
  const hill = Math.sqrt(reach / 1.76)
  const bump = (x: number, y: number, d: number) => {
    let h = ((noise(x * 1.3 + 9, y * 1.3) - 0.5) * 0.18 + (noise(x * 3.1, y * 3.1 + 4) - 0.5) * 0.05) * ease(0.02, 0.5, d)
    // Hills stand beyond the map, in broad steps, and never so steep that they hide a road.
    const beyond = ease(0.05, reach * 0.55, long(x - middle[0], y - middle[1]) - reach)
    if (beyond) {
      const tall = noise((x * 1.05) / hill + 31, (y * 1.05) / hill + 17) * 3
      const floor = Math.floor(tall)
      h += beyond * hill * 0.19 * (floor + ease(0.3, 0.95, tall - floor))
    }
    for (const c of dug.get(square(x, y)) ?? []) {
      const [cx, cy] = [x - c.x, y - c.y]
      const t = Math.sqrt(cx * cx + cy * cy) / c.r
      if (t < 1.5) h += c.r * (t < 1 ? 0.56 * (ease(0.2, 1, t) - 1) + 0.24 * ease(0.62, 1, t) : 0.24 * (1 - ease(1, 1.5, t)))
    }
    for (const one of kept) h *= ease(one.r * 0.75, one.r * 1.5, long(one.x - x, one.y - y))
    return h
  }
  const high = (x: number, y: number) => { const d = off(x, y); return RISE * (1 - ease(-0.035, 0.03, d)) + bump(x, y, d) }

  // ---- The ground --------------------------------------------------------------------------
  const COUNT = 220
  const wide = globe.ball * 2
  // Close together under the map, further apart where the ball falls away.
  const out = (i: number) => { const t = (i / COUNT) * 2 - 1; return Math.sign(t) * (Math.abs(t) * reach * 1.25 + Math.max(0, Math.abs(t) - 0.55) ** 2 * (wide - reach * 1.25) / 0.2025) }
  const [places, spots] = [new Float32Array((COUNT + 1) ** 2 * 3), new Float32Array((COUNT + 1) ** 2 * 2)]
  const at = new Vector3()
  for (let j = 0, n = 0; j <= COUNT; j++, await breathe()) for (let i = 0; i <= COUNT; i++, n++) {
    let [u, v] = [out(i), out(j)]
    // The square's corners would fold over the far side of the ball.
    const from = Math.sqrt(u * u + v * v)
    const most = globe.ball * 2.4
    if (from > most) { u *= most / from; v *= most / from }
    const [x, y] = [middle[0] + u, middle[1] + v]
    globe.at(x, y, high(x, y), at).toArray(places, n * 3)
    spots.set([x, y], n * 2)
  }
  const faces: number[] = []
  for (let j = 0; j < COUNT; j++) for (let i = 0; i < COUNT; i++) { const a = j * (COUNT + 1) + i; faces.push(a, a + 1, a + COUNT + 1, a + 1, a + COUNT + 2, a + COUNT + 1) }
  const form = new BufferGeometry()
  form.setAttribute('position', new BufferAttribute(places, 3))
  form.setAttribute('spot', new BufferAttribute(spots, 2))
  form.setIndex(faces)
  form.computeVertexNormals()
  await breathe()

  const SIDE = 224
  const span = reach * 1.6
  const far = new Uint16Array(SIDE * SIDE)
  for (let j = 0; j < SIDE; j++, await breathe()) for (let i = 0; i < SIDE; i++) far[j * SIDE + i] = DataUtils.toHalfFloat(off(middle[0] + ((i + 0.5) / SIDE * 2 - 1) * span, middle[1] + ((j + 0.5) / SIDE * 2 - 1) * span))
  const chart = new DataTexture(far, SIDE, SIDE, RedFormat, HalfFloatType)
  chart.magFilter = chart.minFilter = LinearFilter
  chart.wrapS = chart.wrapT = ClampToEdgeWrapping
  chart.needsUpdate = true

  const clay = new MeshStandardMaterial({ roughness: 0.94 })
  /** Light that runs out over the ground from a place: x, y, how far, how strong. */
  const wave = { value: new Vector4(0, 0, 0, 0) }
  const said = { wave, chart: { value: chart }, air: { value: new Color(look.air) }, middle: { value: middle }, span: { value: span }, soil: { value: new Color(look.soil) }, deep: { value: new Color(look.deep) }, pale: { value: new Color(look.pale) }, road: { value: new Color(look.road) }, curb: { value: new Color(look.curb) } }
  clay.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, said)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 spot; varying vec2 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = spot;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vSpot; uniform sampler2D chart; uniform vec2 middle; uniform float span; uniform vec4 wave; uniform vec3 soil, deep, pale, road, curb, air;
      float rnd(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(rnd(i), rnd(i + vec2(1, 0)), f.x), mix(rnd(i + vec2(0, 1)), rnd(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `
      vec2 on = (vSpot - middle) / span * .5 + .5;
      float d = texture2D(chart, on).r;
      float px = max(fwidth(d), .0015);
      float patch1 = cloud(vSpot * 1.7) * .6 + cloud(vSpot * 4.3) * .3 + cloud(vSpot * 11.) * .1;
      vec3 ground = mix(deep, soil, smoothstep(.2, .55, patch1));
      ground = mix(ground, pale, smoothstep(.55, .85, patch1) * .7);
      ground *= .97 + .06 * rnd(floor(vSpot * 90.));
      // The road takes light from the ground right beside it.
      ground *= 1. - .42 * exp(-max(d, 0.) * 11.);
      vec3 way = road * (.975 + .05 * rnd(floor(vSpot * 120.)));
      float edge = smoothstep(-.045 - px, -.045 + px, d);
      way = mix(way, curb, edge);
      diffuseColor.rgb = mix(way, ground, smoothstep(-px, px, d));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // Where the ground falls away it is seen through more and more air.
      float veil = 1. - max(0., dot(normalize(vViewPosition), normalize(vNormal)));
      totalEmissiveRadiance += air * pow(veil, 5.) * .6 * smoothstep(.3, .75, d);
      if (wave.w > 0.) {
        float from = distance(vSpot, wave.xy) - wave.z;
        float ring = exp(-from * from * 420.) + .32 * exp(-max(-from, 0.) * 5.) * step(from, 0.);
        totalEmissiveRadiance += mix(vec3(.12, 1., .5), vec3(1., .85, .3), clamp(-from * 3., 0., 1.)) * ring * wave.w * wave.w * .85;
      }`)
  }
  const ground = new Mesh(form, clay)
  ground.receiveShadow = true

  // ---- What lies about --------------------------------------------------------------------------
  const all = new Group()
  all.add(ground)
  const stone = new DodecahedronGeometry(1, 1)
  const points = stone.getAttribute('position')
  for (let i = 0; i < points.count; i++) {
    at.fromBufferAttribute(points, i)
    const by = 0.86 + 0.28 * hash(Math.round(at.x * 40), Math.round(at.y * 40 + at.z * 90))
    points.setXYZ(i, at.x * by, at.y * by, at.z * by)
  }
  stone.computeVertexNormals()
  const [turn, size, lean, spin] = [new Quaternion(), new Vector3(), new Matrix4(), new Matrix4()]
  /** Straight on from a crossing: where there is no road, it is there that the rover tips over the edge. */
  const ahead = (x: number, y: number) => map.places.some(([a, b]) => Math.min(Math.abs(x - a), Math.abs(y - b)) < 0.3 && long(x - a, y - b) < 0.68)
  const strew = (one: BufferGeometry, colour: string, material: Material, count: number, make: () => number) => {
    const put: BufferGeometry[] = []
    for (let tries = 0; tries < 1500 && put.length < count; tries++) {
      const [a, l] = [roll() * Math.PI * 2, Math.sqrt(roll()) * globe.ball * 1.5]
      const [x, y] = [middle[0] + Math.sin(a) * l, middle[1] + Math.cos(a) * l]
      // It keeps as far from the roads as it is large.
      if (off(x, y) < make() || built(x, y, 0.1) || ahead(x, y) || craters.some(c => long(c.x - x, c.y - y) < c.r * 1.2)) continue
      globe.stand(x, y, roll() * 4, high(x, y), spin)
      put.push(tinted(one, colour).applyMatrix4(spin.multiply(lean)))
    }
    if (put.length) all.add(joined(put, material))
    one.dispose()
  }
  strew(stone, look.rock, matte({ roughness: 0.95 }), 60, () => {
    const s = 0.025 + roll() ** 3 * 0.12
    lean.compose(at.set(0, s * 0.35, 0), turn.setFromAxisAngle(size.set(roll() - 0.5, 1, roll() - 0.5).normalize(), roll() * 6), size.set(s * (0.9 + roll() * 0.5), s * (0.7 + roll() * 0.4), s))
    return 0.05 + s * 1.5
  })
  strew(new OctahedronGeometry(1, 0), look.gem, matte({ roughness: 0.2, metalness: 0.05, emissive: look.gem, emissiveIntensity: 0.35 }), 6, () => {
    const s = 0.05 + roll() * 0.05
    lean.compose(at.set(0, s * 0.9, 0), turn.setFromAxisAngle(size.set(1, 0, roll() - 0.5).normalize(), (roll() - 0.5) * 0.7), size.set(s * 0.5, s * 1.7, s * 0.5))
    return 0.06 + s * 1.2
  })
  await breathe()
  return { all, wave, high, craters: craters.filter(({ x, y, r }) => off(x, y) > r + 0.04 && long(x - middle[0], y - middle[1]) < reach + 0.25) }
}
