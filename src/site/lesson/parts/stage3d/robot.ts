// Our robot, which every three dimensional picture shares: a round white body, and a head with a screen for a face, two eyes
// that blink, and a smile. Its front is +z, its up is +y, and one is about its length.
import { CylinderGeometry, Group, Mesh, Shape, ShapeGeometry, TorusGeometry, type BufferGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { bright, joined, matte, shell, tinted } from './kit'

export type Mood = 'calm' | 'glad' | 'sorry'
export const GLOW: Record<Mood, string> = { calm: '#6fe3ff', glad: '#7dffb0', sorry: '#ffc46b' }
/** What our robot is made of. */
export const [WHITE, BLUE, DARK] = ['#fbfaf6', '#2f63ff', '#2a3040']
const glassy = () => shell({ roughness: 0.15, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06 })

const box = (w: number, h: number, d: number, round: number, smooth: number) => new RoundedBoxGeometry(w, h, d, smooth, round)

/** How steeply its back falls away behind its neck: so its deck and the panel hide behind its head when it faces us. */
const FALL = 0.44
const [BEGINS, FLOOR, TOP] = [0.1, 0.02, 0.27]
/** How far the back has fallen at a place, with a soft beginning. */
const fallen = (z: number) => { const by = BEGINS - z; return by < 0 ? 0 : by < 0.16 ? (by * by) / 0.32 * FALL : (by - 0.08) * FALL }
/** Lets the top of a form fall away with the back. */
function sloped(form: BufferGeometry): BufferGeometry {
  const [places, ways] = [form.getAttribute('position'), form.getAttribute('normal')]
  for (let i = 0; i < places.count; i++) {
    const [y, z, up] = [places.getY(i), places.getZ(i), ways.getY(i)]
    const much = Math.max(0, (y - FLOOR) / (TOP - FLOOR))
    places.setY(i, y - fallen(z) * much)
    const [ny, nz] = [up, ways.getZ(i) - Math.max(0, up) * Math.min(1, Math.max(0, (BEGINS - z) / 0.16)) * FALL]
    const long = Math.hypot(ways.getX(i), ny, nz) || 1
    ways.setXYZ(i, ways.getX(i) / long, ny / long, nz / long)
  }
  return form
}
/** How high its back is at a place, for what stands on it. */
export const backAt = (z: number) => TOP - fallen(z)

/** Its body, with the sun panel on its back and lamps before and behind. */
export function bodyOf() {
  const body = new Group()
  const Z = -0.215
  // The panel lies on the slope.
  const laid = (form: BufferGeometry) => form.rotateX(-Math.atan(FALL)).translate(0, backAt(Z), Z)
  body.add(
    joined([
      sloped(tinted(box(0.56, 0.21, 0.88, 0.095, 6), WHITE, 0, 0.165, -0.01)), tinted(box(0.575, 0.05, 0.8, 0.024, 3), BLUE, 0, 0.095, -0.01),
      laid(tinted(box(0.4, 0.035, 0.34, 0.016, 3), WHITE, 0, 0.012, 0)),
    ], shell()),
    joined([
      tinted(box(0.44, 0.13, 0.78, 0.06, 4), DARK, 0, 0.03, 0),
      ...[-0.17, 0.17].map(x => tinted(new CylinderGeometry(0.045, 0.05, 0.05, 20).rotateX(Math.PI / 2), DARK, x, 0.17, 0.425)),
    ], matte()),
    joined([-0.121, 0, 0.121].flatMap(x => [-0.076, 0.076].map(z => laid(tinted(box(0.108, 0.02, 0.138, 0.008, 2), '#1d3fae', x, 0.03, z)))), glassy(), false),
    // Lamps in front, and a red one at each side behind.
    joined([-0.17, 0.17].flatMap(x => [
      tinted(new CylinderGeometry(0.034, 0.034, 0.054, 20).rotateX(Math.PI / 2), '#fff3cf', x, 0.17, 0.427), tinted(box(0.08, 0.03, 0.02, 0.008, 1), '#ff5a4d', x, 0.095, -0.447),
    ]), bright(), false),
  )
  return body
}

/** Its head, about its own middle. */
export function headOf() {
  const head = new Group()
  head.add(
    joined([tinted(box(0.56, 0.32, 0.27, 0.125, 7), WHITE), ...[-1, 1].map(side => tinted(new CylinderGeometry(0.075, 0.075, 0.05, 24).rotateZ(Math.PI / 2), BLUE, side * 0.285, 0, -0.01))], shell()),
    joined([tinted(box(0.47, 0.235, 0.06, 0.03, 4), '#0b1020', 0, -0.002, 0.117)], glassy(), false),
  )
  const light = bright(GLOW.calm)
  const eyes = [-1, 1].map(side => {
    const eye = new Group()
    eye.position.set(side * 0.105, 0.004, 0.149)
    const open = new Mesh(tinted(new ShapeGeometry(pill(0.074, 0.112, 0.037), 12)), light)
    const smile = new Mesh(tinted(new TorusGeometry(0.043, 0.0135, 10, 24, Math.PI)), light)
    smile.position.y = -0.018
    eye.add(open, smile)
    head.add(eye)
    return { eye, open, smile, side }
  })
  return {
    head,
    /** `lids` closes its eyes, 0 to 1. */
    look(mood: Mood, lids: number) {
      for (const { eye, open, smile, side } of eyes) {
        const glad = mood === 'glad'
        open.visible = !glad
        smile.visible = glad
        eye.scale.set(1, glad ? 1 : Math.max(0.09, 1 - lids) * (mood === 'sorry' ? 0.62 : 1), 1)
        eye.rotation.z = mood === 'sorry' ? side * -0.32 : 0
      }
      light.color.set(GLOW[mood])
    },
  }
}

/** A tall box with round ends, about its middle. */
function pill(w: number, h: number, r: number) {
  const shape = new Shape()
  shape.moveTo(-w / 2, -h / 2 + r)
  shape.absarc(0, -h / 2 + r, w / 2, Math.PI, Math.PI * 2, false)
  shape.lineTo(w / 2, h / 2 - r)
  shape.absarc(0, h / 2 - r, w / 2, 0, Math.PI, false)
  return shape
}
