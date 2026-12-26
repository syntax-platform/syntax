// How a star is won. One on the way leaps out from before the rover and flies into the count. The last one is caught:
// it lifts off, circles the rover on a closing spiral, hangs over it, and the rover jumps, turns once in the air, takes it,
// lands facing us, holds it up, and lets it go into the count at the corner of the picture. Everything here is worked out
// from the time alone, in milliseconds from when the rover is at the pad, so any moment can be drawn.
import { BoxGeometry, BufferAttribute, BufferGeometry, Matrix4, Mesh, Quaternion, Vector3 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { matte, tinted } from '../../stage3d/kit'

export const LEAP = { from: -300, top: 180, hang: 300, home: 760 }
export const CATCH = { from: -380, meets: 900, jumps: 1060, takes: 1270, lands: 1480, lets: 1880, home: 2300 }
/** How high a star hangs over its pad, and over the head of a rover that holds it. */
export const HANG = 0.36
const HOLDS = 0.67
const JUMP = 0.44
const COUNT = 56
const COLOURS = ['#ffc928', '#ffc928', '#ffe27a', '#fff6d8', '#4a7dff', '#6bffab', '#ff7a59']
export const part = (ms: number, from: number, to: number) => Math.min(1, Math.max(0, (ms - from) / (to - from)))
const out = (t: number) => 1 - (1 - t) ** 3
const inn = (t: number) => t * t * t
export const smooth = (t: number) => { const at = Math.min(1, Math.max(0, t)); return at ** 3 * (10 - 15 * at + 6 * at ** 2) }
const hump = (t: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, t)))

/** A star at a moment: how far out from the middle of its pad and in which direction (quarter turns from north), how high,
    how far on its way into the count, how it is stretched, and how much it shines. */
export interface Flown { out: number; way: number; high: number; home: number; bow: number; wide: number; tall: number; spin: number; flash: number; done: boolean }

export function leapAt(ms: number): Flown {
  const crouch = hump(part(ms, LEAP.from, LEAP.from + 110))
  const up = out(part(ms, LEAP.from + 100, LEAP.top))
  const stretch = hump(part(ms, LEAP.from + 100, LEAP.from + 320))
  const pop = hump(part(ms, LEAP.top - 60, LEAP.top + 130))
  const home = part(ms, LEAP.hang, LEAP.home)
  return {
    out: 0, way: 0, high: HANG - 0.09 * crouch + 0.62 * up, home: inn(home), bow: hump(home),
    wide: 1 + 0.32 * crouch - 0.24 * stretch + 0.5 * pop + 0.22 * up, tall: 1 - 0.42 * crouch + 0.42 * stretch + 0.5 * pop + 0.22 * up,
    spin: up * Math.PI * 4 + inn(home) * Math.PI * 2, flash: ms < LEAP.top - 40 ? 0 : 1 - part(ms, LEAP.top - 40, LEAP.top + 260), done: ms >= LEAP.home,
  }
}

/** The rover while it catches the last star: how far it has turned (quarters to the right), how high it is over the
    ground, how it is squashed, how its wheels stand along the circle, and where it looks. */
export interface Catching { round: number; up: number; tall: number; wheels: number; way: number; lifts: number }
/** `faces` is how the rover came to the pad, and `by` how far south is from there: south is where the learner is. */
export function caughtAt(ms: number, faces: number, by: number): { star: Flown; rover: Catching } {
  const side = by < 0 ? -1 : 1
  // ---- The rover: it goes round after the star until it faces us, crouches, jumps and turns once, lands, and settles.
  const [air, since] = [part(ms, CATCH.jumps, CATCH.lands), Math.max(0, ms - CATCH.lands) / 1000]
  const up = JUMP * 4 * air * (1 - air)
  const [turning, crouch] = [part(ms, 120, 860), smooth(part(ms, CATCH.meets - 30, CATCH.jumps - 20)) * (1 - part(ms, CATCH.jumps - 10, CATCH.jumps + 50))]
  const tall = 1 - 0.17 * crouch + 0.16 * hump(part(ms, CATCH.jumps, CATCH.jumps + 230)) - 0.4 * Math.exp(-since * 9.5) * Math.sin(since * 23)
  // ---- The star.
  const lift = out(part(ms, CATCH.from, 0))
  const round = part(ms, CATCH.from + 160, CATCH.meets)
  const circle = 0.35 * round + 0.65 * round * round * (3 - 2 * round)
  const way = faces + side * (Math.abs(by) + 4) * circle
  const wide = 0.62 * smooth(part(ms, CATCH.from + 60, 180)) * (1 - round ** 2.2)
  const free = HANG + 0.3 * lift + 0.36 * smooth(part(ms, 260, CATCH.meets)) + 0.025 * hump(part(ms, CATCH.meets, CATCH.jumps))
  const held = smooth(part(ms, CATCH.takes - 50, CATCH.takes + 40))
  const high = free + (up + HOLDS * (0.4 + 0.6 * tall) - free) * held
  const home = part(ms, CATCH.lets, CATCH.home)
  const [wakes, pop] = [hump(part(ms, CATCH.from, CATCH.from + 170)), hump(part(ms, CATCH.takes - 30, CATCH.takes + 170))]
  const goes = hump(part(ms, CATCH.lets - 90, CATCH.lets + 70))
  return {
    star: {
      out: wide, way, high: high - 0.05 * wakes - 0.05 * goes, home: inn(home), bow: hump(home),
      wide: 1 + 0.24 * wakes + 0.55 * pop + 0.2 * held + 0.2 * goes, tall: 1 - 0.3 * wakes + 0.55 * pop + 0.2 * held - 0.22 * goes,
      spin: Math.PI * 2 * (2 * circle + smooth(part(ms, CATCH.jumps, CATCH.lands)) + inn(home)), flash: ms < CATCH.takes - 30 ? 0 : 1 - part(ms, CATCH.takes - 30, CATCH.takes + 420), done: ms >= CATCH.home,
    },
    rover: {
      round: by * smooth(turning) + side * 4 * smooth(air), up, tall, wheels: by ? hump(turning) : 0, way,
      lifts: 0.18 * smooth(part(ms, CATCH.from, 200)) * (1 - smooth(part(ms, 640, CATCH.meets))),
    },
  }
}

/** The cubes: they burst from where the star is at its top, fall back to the planet and bounce once. */
export function cubes() {
  const one = new BoxGeometry(1, 1, 1)
  const form = mergeGeometries(Array.from({ length: COUNT }, (_, i) => tinted(one, COLOURS[i % COLOURS.length])))
  one.dispose()
  const [corners, faces] = [form.getAttribute('position') as BufferAttribute, form.getAttribute('normal') as BufferAttribute]
  const [box, flat] = [corners.array.slice(0, 108), faces.array.slice(0, 108)]
  const mesh = new Mesh<BufferGeometry>(form, matte({ roughness: 0.45, emissive: '#ffffff', emissiveIntensity: 0.08 }))
  mesh.castShadow = true
  mesh.frustumCulled = false
  mesh.visible = false
  /** Every corner is put where it belongs here: it is little work, and spares the picture card a program of its own. */
  const put = (i: number, { elements: e }: Matrix4, size: number) => {
    const [to, way] = [corners.array, faces.array]
    for (let k = 0, at = i * 108; k < 108; k += 3, at += 3) {
      const [x, y, z, a, b, c] = [box[k]!, box[k + 1]!, box[k + 2]!, flat[k]!, flat[k + 1]!, flat[k + 2]!]
      for (let n = 0; n < 3; n++) {
        to[at + n] = e[n]! * x + e[n + 4]! * y + e[n + 8]! * z + e[n + 12]!
        way[at + n] = size ? (e[n]! * a + e[n + 4]! * b + e[n + 8]! * c) / size : 0
      }
    }
  }
  let seed = 7
  const roll = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const all = Array.from({ length: COUNT }, () => {
    const [round, push] = [roll() * Math.PI * 2, 0.35 + roll() * 0.95]
    return { x: Math.cos(round) * push, z: Math.sin(round) * push, y: 0.5 + roll() * 1.5, size: 0.022 + roll() * 0.034, spin: new Vector3(roll() - 0.5, roll() - 0.5, roll() - 0.5).normalize(), fast: 5 + roll() * 9, long: 900 + roll() * 700 }
  })
  const [m, q, p, s] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3()]
  const G = 3.4
  return {
    mesh,
    /** So long after they burst, from so high over the pad. */
    show(ms: number, start: number) {
      mesh.visible = ms > 0 && ms < 1600
      if (!mesh.visible) return
      all.forEach((one, i) => {
        const t = ms / 1000
        if (ms > one.long) return put(i, m.makeScale(0, 0, 0), 0)
        let y = start + one.y * t - (G * t * t) / 2
        const floor = one.size / 2
        if (y < floor) {
          // The one bounce, from when it came down.
          const down = (one.y + Math.sqrt(one.y ** 2 + 2 * G * start)) / G
          const [since, speed] = [t - down, Math.sqrt(one.y ** 2 + 2 * G * start) * 0.36]
          y = Math.max(floor, floor + speed * since - (G * since * since) / 2)
        }
        const slow = (1 - Math.exp(-2.4 * t)) / 2.4
        const fade = 1 - part(t * 1000, one.long * 0.62, one.long)
        const size = one.size * fade * (t < 0.06 ? t / 0.06 : 1)
        put(i, m.compose(p.set(one.x * slow * 1.5, y, one.z * slow * 1.5), q.setFromAxisAngle(one.spin, one.fast * slow * 2), s.setScalar(size)), size)
      })
      corners.needsUpdate = faces.needsUpdate = true
    },
  }
}
