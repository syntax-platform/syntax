// The ball the map is laid on. A place of the map keeps its distance and its direction from the middle, so a road goes
// on as far as it is long while the ground falls away under it. One is the length of one road.
import { Matrix4, Vector3 } from 'three'

export interface Globe {
  ball: number
  /** A place of the map, so high over the ground. */
  at(x: number, y: number, high?: number, into?: Vector3): Vector3
  /** Stands a thing there: its up away from the ball, its front the way it faces, in quarter turns from north. */
  stand(x: number, y: number, turn: number, high?: number, into?: Matrix4): Matrix4
}

export function globeOf(middle: readonly [number, number], ball: number): Globe {
  const at = (x: number, y: number, high = 0, into = new Vector3()) => {
    const [u, v] = [x - middle[0], y - middle[1]]
    const long = Math.sqrt(u * u + v * v)
    const angle = long / ball
    const out = long > 1e-6 ? ((ball + high) * Math.sin(angle)) / long : 0
    return into.set(out * u, (ball + high) * Math.cos(angle) - ball, -out * v)
  }
  const [here, on, up, side] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]
  return {
    ball, at,
    stand(x, y, turn, high = 0, into = new Matrix4()) {
      at(x, y, high, here)
      up.set(here.x, here.y + ball, here.z).normalize()
      const way = (turn * Math.PI) / 2
      at(x + Math.sin(way) * 0.01, y + Math.cos(way) * 0.01, high, on).sub(here)
      on.addScaledVector(up, -on.dot(up)).normalize()
      side.crossVectors(up, on)
      return into.makeBasis(side, up, on).setPosition(here)
    },
  }
}
