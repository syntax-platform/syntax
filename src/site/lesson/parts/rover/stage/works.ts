// What people have put on the roads: the lines, and a barrier over a road that is closed.
import { CylinderGeometry, type BufferGeometry, type Group, type Matrix4, type Scene } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { RoadMap, RoverPlace } from '@syntax-platform/course'
import type { Globe } from './globe'
import { joined, matte, tinted } from '../../stage3d/kit'
import { RISE } from './land'

export function worksOn(to: Scene | Group, map: RoadMap, goals: readonly RoverPlace[], globe: Globe, look: { line: string }, matrix: Matrix4) {
  const lines: BufferGeometry[] = []
  const dash = tinted(new RoundedBoxGeometry(0.036, 0.006, 0.13, 1, 0.003), look.line)
  for (const [[ax, ay], [bx, by]] of map.roads) for (const t of [0.34, 0.5, 0.66]) {
    const [x, y] = [ax + (bx - ax) * t, ay + (by - ay) * t]
    if (goals.some(([gx, gy]) => Math.hypot(gx - x, gy - y) < 0.4)) continue
    lines.push(dash.clone().applyMatrix4(globe.stand(x, y, ax === bx ? 0 : 1, RISE + 0.001, matrix)))
  }
  if (lines.length) to.add(joined(lines, matte({ roughness: 0.6 }), false))

  const [RED, WHITE] = ['#ff5547', '#fff7ee']
  const plank = [-2, -1, 0, 1, 2].map(i => tinted(new RoundedBoxGeometry(0.1, 0.09, 0.05, 2, 0.012), i % 2 ? WHITE : RED, i * 0.092, 0.19, 0))
  const legs = [-0.17, 0.17].map(x => tinted(new CylinderGeometry(0.016, 0.02, 0.2, 10), WHITE, x, 0.1, 0))
  const bars = map.roads.filter(([a, b]) => map.shut(a, b)).flatMap(([a, b]) => {
    globe.stand((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[0] === b[0] ? 0 : 1, RISE, matrix)
    return [...plank, ...legs].map(one => one.clone().applyMatrix4(matrix))
  })
  if (bars.length) to.add(joined(bars, matte({ roughness: 0.45 })))
}
