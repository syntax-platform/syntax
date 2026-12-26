// Two shy ones that live in craters. They look out, watch the rover go by, and duck when it comes close.
import { CapsuleGeometry, Group, SphereGeometry, type Matrix4, type Scene } from 'three'
import { joined, shell, tinted } from '../../stage3d/kit'
import type { Globe } from './globe'

const smooth = (t: number) => { const at = Math.min(1, Math.max(0, t)); return at * at * (3 - 2 * at) }

export function shyOf(scene: Scene, globe: Globe, craters: readonly { x: number; y: number; r: number }[], high: (x: number, y: number) => number, { skin, belly }: { skin: string; belly: string }, matrix: Matrix4) {
  const homes: { x: number; y: number; r: number }[] = []
  for (const one of [...craters].sort((a, b) => Math.abs(a.r - 0.13) - Math.abs(b.r - 0.13))) {
    if (homes.length < 2 && one.r > 0.055 && homes.every(home => Math.hypot(home.x - one.x, home.y - one.y) > 0.8)) homes.push(one)
  }
  const looks = shell({ roughness: 0.45, clearcoat: 0.4 })
  const all = homes.map(({ x, y, r }, i) => {
    const hole = new Group()
    hole.applyMatrix4(globe.stand(x, y, 2, high(x, y), matrix))
    const size = Math.min(1.25, Math.max(0.65, r / 0.12))
    const one = joined([
      tinted(new CapsuleGeometry(0.05, 0.05, 8, 18), skin, 0, 0.03), tinted(new SphereGeometry(0.036, 14, 10).scale(1, 1.2, 0.5), belly, 0, 0.012, 0.038),
      ...[-1, 1].flatMap(side => [
        tinted(new SphereGeometry(0.021, 14, 10), '#ffffff', side * 0.021, 0.062, 0.036), tinted(new SphereGeometry(0.0115, 10, 8), '#10152a', side * 0.022, 0.062, 0.05),
        tinted(new CapsuleGeometry(0.007, 0.03, 4, 8).rotateZ(-side * 0.45), skin, side * 0.028, 0.115, 0), tinted(new SphereGeometry(0.013, 10, 8), '#ffd27a', side * 0.036, 0.136, 0),
      ]),
    ], looks)
    one.scale.setScalar(size)
    hole.add(one)
    scene.add(hole)
    return { one, x, y, size, late: 700 + i * 1500 }
  })
  return {
    /** `near` is where the rover stands. */
    show(ms: number, near: { x: number; y: number }) {
      for (const { one, x, y, size, late } of all) {
        const [dx, dy] = [near.x - x, near.y - y]
        const t = (ms + late) % 5200
        // Up, a look round, and down again. With the rover close it is hardly to be seen.
        const out = ms ? smooth((t - 900) / 260) * (1 - smooth((t - 4300) / 200)) * smooth((Math.hypot(dx, dy) - 0.5) / 0.18) : 1
        one.position.y = (-0.15 + 0.15 * out) * size
        one.visible = out > 0.02
        // South is where we are, and it looks a little our way.
        one.rotation.y = Math.max(-0.9, Math.min(0.9, Math.atan2(dx, -dy) * 0.6)) + Math.sin(ms / 610 + late) * 0.12
        one.rotation.z = Math.sin(ms / 430 + late) * 0.06
      }
    },
  }
}
