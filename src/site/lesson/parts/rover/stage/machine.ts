// The rover: a toy of a few round parts. Its front is +z, its up is +y, and one is about its length.
import {
  CapsuleGeometry, CylinderGeometry, Group, LatheGeometry, Mesh, PointLight, Quaternion, SphereGeometry, Vector2, Vector3, type Texture,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { AXLE, SIZE, TRACK, WHEEL as R } from '../path'
import type { Pose } from '../ride'
import { backAt, BLUE, bodyOf, DARK, GLOW, headOf, type Mood } from '../../stage3d/robot'
import { bright, glowing, joined, matte, shell, tinted } from '../../stage3d/kit'

/** Its head turns no further than this from its body, in radians. */
export const NECK = (75 * Math.PI) / 180
const [TYRE, HUB] = ['#23262f', '#ffb43a']

/** `glow` is a soft round light. */
export function machineOf(glow: Texture) {
  const [skin, plain] = [shell(), matte()]
  const whole = new Group()
  const box = (w: number, h: number, d: number, round: number, smooth: number) => new RoundedBoxGeometry(w, h, d, smooth, round)

  // ---- Wheels ------------------------------------------------------------------------------
  const bar = box(0.125, 0.026, 0.03, 0.009, 1)
  const round = new LatheGeometry([[0, -0.075], [0.1, -0.075], [0.138, -0.068], [0.158, -0.045], [R - 0.004, -0.018], [R - 0.004, 0.018], [0.158, 0.045], [0.138, 0.068], [0.1, 0.075], [0, 0.075]].map(([x, y]) => new Vector2(x, y)), 30).rotateZ(Math.PI / 2)
  const tyre = joined([
    tinted(round, TYRE), ...[-1, 1].map(side => tinted(new SphereGeometry(0.034, 12, 8), DARK, side * 0.066)),
    ...Array.from({ length: 14 }, (_, i) => tinted(bar, TYRE, 0, R, 0).rotateX((i / 14) * Math.PI * 2)),
  ], plain)
  const cap = joined([tinted(new CylinderGeometry(0.082, 0.092, 0.16, 24).rotateZ(Math.PI / 2), HUB)], skin)
  const wheels = [-1, 1].flatMap(side => [AXLE, 0, -AXLE].map(z => {
    const [steer, wheel] = [new Group(), new Group()]
    wheel.add(tyre.clone(), cap.clone())
    steer.add(wheel)
    steer.position.set(side * TRACK, R + 0.012, z)
    whole.add(steer)
    return { steer, wheel, side, z }
  }))

  // ---- Body, which hangs on its springs -------------------------------------------------------
  const body = bodyOf()
  body.position.y = 0.2
  whole.add(body)

  // ---- Head: a screen for a face, on a neck -----------------------------------------------------
  const neck = new Group()
  neck.position.set(0, 0.29, 0.2)
  body.add(neck)
  neck.add(joined([tinted(new CapsuleGeometry(0.05, 0.1, 6, 16), DARK, 0, 0.05, 0)], plain))
  const { head, look } = headOf()
  head.position.y = 0.275
  neck.add(head)
  // The mast, with a lamp that says how it goes.
  const mast = new Group()
  mast.position.set(-0.232, backAt(-0.3) - 0.01, -0.3)
  body.add(mast)
  mast.add(joined([tinted(new CylinderGeometry(0.024, 0.03, 0.03, 16), BLUE, 0, 0.006, 0), tinted(new CylinderGeometry(0.011, 0.016, 0.42, 10), DARK, 0, 0.21, 0)], plain))
  const lamp = bright('#ffd76a')
  const bulb = new Mesh(tinted(new SphereGeometry(0.045, 20, 16)), lamp)
  bulb.position.y = 0.44
  bulb.castShadow = true
  const halo = glowing(glow, '#ffd76a', 0.55)
  halo.position.y = 0.44
  halo.scale.setScalar(0.34)
  mast.add(bulb, halo)
  const beam = new PointLight('#fff0c4', 0, 1.4, 1.6)
  beam.position.set(0, 0.2, 0.75)
  body.add(beam)

  const [q, tilt] = [new Quaternion(), new Vector3()]
  return {
    whole, beam,
    /** Takes a pose of the ride. `peek` is how far its head turns to the right to see who is looking, in radians, and `lids` closes its eyes. */
    pose(pose: Pose, { mood, peek, lids, nod }: { mood: Mood; peek: number; lids: number; nod: number }) {
      body.rotation.set(-pose.lean * 1.1, 0, pose.roll * 1.2)
      body.position.y = 0.2 - pose.low * 0.5
      mast.rotation.set(pose.whip, 0, pose.sway)
      tilt.set(1, 0, 0)
      for (const { steer, wheel, side, z } of wheels) {
        // Its right is -x. For a turn on the spot every wheel stands along the circle.
        steer.rotation.y = (z ? (z > 0 ? -pose.front : -pose.rear) : 0) + pose.wheels * Math.atan2(-side * z, TRACK)
        wheel.quaternion.copy(q.setFromAxisAngle(tilt, (side > 0 ? pose.left : pose.right) / (R * SIZE)))
      }
      const looks = (pose.looks - pose.turn) * (Math.PI / 2)
      neck.rotation.y = -Math.max(-NECK, Math.min(NECK, looks + peek))
      head.rotation.set(-0.3 + nod - pose.lean, 0, 0)
      look(mood, lids)
      lamp.color.set(mood === 'calm' ? '#ffd76a' : GLOW[mood])
      halo.material.color.copy(lamp.color)
    },
  }
}
