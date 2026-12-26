// Somebody lives here: a small base behind the map, with a lit window, a dish that turns and a flag.
import { CylinderGeometry, type BufferAttribute, Group, LatheGeometry, PlaneGeometry, SphereGeometry, TorusGeometry, Vector2, type Matrix4, type Scene } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { RoverPlace } from '@syntax-platform/course'
import { bright, joined, matte, shell, tinted } from '../../stage3d/kit'
import { BLUE, DARK, WHITE } from '../../stage3d/robot'
import type { Globe } from './globe'

const [WARM, GOLD] = ['#ffd27a', '#ffc928']
/** Behind the furthest road nothing can stand before one. It keeps away from a star that hangs there. */
export function baseFor(box: { left: number; right: number; high: number }, goals: readonly RoverPlace[]) {
  const y = box.high + 0.74
  const wide = box.right - box.left
  const places = [0.3, 0.7, 0.5].map(part => box.left + wide * part)
  const clear = (x: number) => Math.min(1.2, ...goals.filter(goal => goal[1] > box.high - 1).map(goal => Math.abs(goal[0] - x)))
  const x = places.reduce((best, one) => (clear(one) > clear(best) + 0.05 ? one : best))
  return { x, y, r: 0.4 }
}

export function baseOf(scene: Scene, globe: Globe, { x, y }: { x: number; y: number }, high: number, matrix: Matrix4) {
  const all = new Group()
  all.applyMatrix4(globe.stand(x, y, 2, high - 0.012, matrix))
  const dome = (r: number, colour: string, at: number) => tinted(new SphereGeometry(r, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), colour, at)
  const ring = (r: number, thick: number, colour: string, at: number, up: number) => tinted(new TorusGeometry(r, thick, 8, 32).rotateX(Math.PI / 2), colour, at, up)
  const small = 0.23
  all.add(
    joined([
      dome(0.17, WHITE, 0), dome(0.105, WHITE, small),
      tinted(new CylinderGeometry(0.045, 0.045, 0.16, 16).rotateZ(Math.PI / 2), WHITE, 0.15, 0.04),
      ring(0.171, 0.012, BLUE, 0, 0.012), ring(0.106, 0.01, BLUE, small, 0.01), ring(0.1, 0.008, BLUE, 0, 0.137),
      tinted(new RoundedBoxGeometry(0.082, 0.11, 0.07, 2, 0.02), BLUE, 0, 0.05, 0.142),
    ], shell()),
    joined([
      tinted(new CylinderGeometry(0.007, 0.007, 0.13, 8), DARK, small, 0.16), tinted(new CylinderGeometry(0.008, 0.01, 0.36, 8), DARK, -0.3, 0.18, 0.02),
      tinted(new CylinderGeometry(0.03, 0.045, 0.05, 14), DARK, -0.02, 0.18, -0.03),
    ], matte()),
    joined([
      tinted(new RoundedBoxGeometry(0.046, 0.07, 0.02, 2, 0.008), WARM, 0, 0.05, 0.172),
      ...[-0.62, 0.62].map(way => tinted(new SphereGeometry(0.024, 14, 10), WARM, Math.sin(way) * 0.152, 0.075, Math.cos(way) * 0.152)),
      tinted(new SphereGeometry(0.021, 14, 10), WARM, small + 0.02, 0.055, 0.086), tinted(new SphereGeometry(0.012, 10, 8), '#ff7a59', small, 0.23), tinted(new SphereGeometry(0.014, 10, 8), GOLD, -0.3, 0.365, 0.02),
    ], bright(), false),
  )
  const dish = new Group()
  dish.position.set(-0.02, 0.205, -0.03)
  const bowl = new LatheGeometry([[0, 0], [0.04, 0.006], [0.075, 0.024], [0.1, 0.052], [0.094, 0.055], [0.07, 0.032], [0.036, 0.014], [0, 0.009]].map(([a, b]) => new Vector2(a, b)), 28)
  dish.add(joined([tinted(bowl, WHITE), tinted(new CylinderGeometry(0.004, 0.004, 0.075, 6), DARK, 0, 0.04), tinted(new SphereGeometry(0.012, 10, 8), GOLD, 0, 0.08)].map(one => one.rotateX(0.95).translate(0, 0.02, 0)), shell()))
  const flag = flagOf()
  flag.mesh.position.set(-0.3, 0.355, 0.02)
  all.add(dish, flag.mesh)
  scene.add(all)
  return {
    show(ms: number) {
      dish.rotation.y = -0.5 + Math.sin(ms / 2600) * 1.1
      flag.wave(ms)
    },
  }
}

/** Ours: a gold star on blue, which waves from its pole. */
function flagOf() {
  const [WIDE, TALL] = [0.17, 0.105]
  const cloth = new PlaneGeometry(WIDE, TALL, 10, 3)
  const mark = new CylinderGeometry(0.03, 0.03, 0.001, 5).rotateX(Math.PI / 2).rotateZ(Math.PI)
  // A cloth for each side: a material with two sides is a program of its own, and an old phone takes seconds over it.
  const behind = cloth.clone().rotateY(Math.PI)
  const mesh = joined([tinted(cloth, BLUE, WIDE / 2, -TALL / 2), tinted(behind, BLUE, WIDE / 2, -TALL / 2), tinted(mark, GOLD, WIDE / 2, -TALL / 2, 0.004), tinted(mark, GOLD, WIDE / 2, -TALL / 2, -0.004)], matte({ roughness: 0.6 }))
  const places = mesh.geometry.getAttribute('position') as BufferAttribute
  const flat = places.array.slice()
  return {
    mesh,
    wave(ms: number) {
      for (let i = 0; i < places.count; i++) {
        const x = flat[i * 3]!
        places.setZ(i, flat[i * 3 + 2]! + Math.sin(x * 34 - ms / 210) * 0.16 * x)
        places.setY(i, flat[i * 3 + 1]! - x * x * 0.7)
      }
      places.needsUpdate = true
    },
  }
}
