// The goals: a landing pad with a star that hangs over it, which leaps and flies into the count once the rover is there.
import {
  CircleGeometry, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, Mesh, RingGeometry, ShaderMaterial, Shape, Vector3, type Matrix4, type Scene, type Texture, type Vector4,
} from 'three'
import type { RoverPlace } from '@syntax-platform/course'
import type { Globe } from './globe'
import { glowing, joined, matte, shell, tinted } from '../../stage3d/kit'
import { RISE } from './land'
import { TAIL, tailOf } from './tail'
import { CATCH, caughtAt, cubes, HANG, LEAP, leapAt } from './win'

/** The star the rover catches: which goal's, how the rover came there, and how far south is from that, in quarter turns. */
export interface Prize { goal: number; faces: number; by: number }

const WON = '#22c46b'
/** How tall a star is, how small it may get in the picture, in pixels, and how many times larger it is drawn for that at most. */
const [TALL, LEAST, MOST] = [0.27, 15, 2.1]

export function padsOf(scene: Scene, goals: readonly RoverPlace[], globe: Globe, glow: Texture, look: { goal: string }, matrix: Matrix4) {
  const gemForm = tinted(star())
  const gold = shell({ color: '#ffc928', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.2, emissive: '#ff9a00', emissiveIntensity: 0.22 })
  const pads = goals.map(([x, y]) => {
    const pad = new Group()
    pad.applyMatrix4(globe.stand(x, y, 2, RISE + 0.002, matrix))
    const colour = matte({ color: look.goal, roughness: 0.5, emissive: look.goal, emissiveIntensity: 0.25 })
    pad.add(joined([tinted(new RingGeometry(0.215, 0.29, 64).rotateX(-Math.PI / 2)), tinted(new CircleGeometry(0.07, 40).rotateX(-Math.PI / 2))], colour, false))
    const bits = cubes()
    pad.add(bits.mesh)
    const beam = { colour: { value: new Color(look.goal) }, much: { value: 1 } }
    pad.add(new Mesh(new CylinderGeometry(0.25, 0.25, 0.8, 48, 1, true).translate(0, 0.4, 0), new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, uniforms: beam,
      vertexShader: 'varying float h; void main() { h = position.y / .8; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying float h; uniform vec3 colour; uniform float much; void main() { gl_FragColor = vec4(mix(colour, vec3(1.), .35), pow(1. - h, 2.2) * .5 * much); }',
    })))
    const gem = new Mesh(gemForm, gold)
    gem.castShadow = true
    const shine = glowing(glow, '#ffd76a', 0.4)
    const tail = tailOf()
    pad.add(gem, shine, tail.mesh)
    scene.add(pad)
    return { colour, bits, beam, gem, shine, tail, pad, x, y }
  })
  const seen = new Vector3()
  return {
    /** `won` is how long ago the rover was at each, less than nothing before it is there, and nothing at all when it never
        will be. `into` is the place of the count for a pad, `eye` where all is seen from, `unit` how many
        pixels one road's length has one step before the eye, and `wave` the light on the ground. */
    show(ms: number, won: readonly number[], prize: Prize | null, into: (pad: Group) => Vector3, eye: Vector3, unit: number, wave: Vector4) {
      wave.w = 0
      pads.forEach(({ colour, bits, beam, gem, shine, tail, pad, x, y }, i) => {
        const since = won[i]!
        const last = prize?.goal === i
        const [from, top, lands, home] = last ? [CATCH.from, CATCH.takes, CATCH.lands, CATCH.home] : [LEAP.from, LEAP.top, LEAP.top, LEAP.home]
        const flown = (at: number) => (last ? caughtAt(at, prize.faces, prize.by).star : leapAt(at))
        const goes = since > from
        const star = flown(goes ? since : from)
        // It is green from when the light runs out over the ground.
        colour.color.set(since > lands ? WON : look.goal)
        colour.emissive.copy(colour.color)
        beam.colour.value.copy(colour.color)
        beam.much.value = goes ? Math.max(0, 1 - (since - from) / 500) : 0.85 + Math.sin(ms / 480) * 0.15
        bits.show(since - top, flown(top).high)
        if (since > lands && since < lands + 1380) wave.set(x, y, ((since - lands) / 1000) * 1.9, 1 - (since - lands) / 1380)
        gem.visible = shine.visible = !star.done
        tail.mesh.visible = goes && since < home + TAIL
        const count = goes ? into(pad) : null
        /** Out from the pad along the ground, up, and then into the count in a bow. */
        const at = (when: number, to: Vector3) => {
          const one = when === since ? star : flown(when)
          const way = one.way * (Math.PI / 2)
          to.set(Math.sin(way) * one.out, one.high, -Math.cos(way) * one.out)
          if (one.home && count) { to.lerp(count, one.home); to.y += one.bow * 0.22 }
          return to
        }
        if (tail.mesh.visible) tail.show(since, from, at, when => 1 - 0.8 * flown(when).home, pad.worldToLocal(seen.copy(eye)))
        if (star.done) return
        if (goes) at(since, gem.position)
        else gem.position.set(0, HANG + Math.sin(ms / 520) * 0.03, 0)
        // Far away it is drawn larger, so that it is seen on a large map too. Once it flies it has its own size.
        const grown = 1 + (Math.min(MOST, Math.max(1, (LEAST * eye.distanceTo(pad.position)) / (TALL * unit))) - 1) * (goes ? Math.max(0, 1 - (since - from) / 300) : 1)
        gem.position.y += (grown - 1) * TALL * 0.4
        shine.position.copy(gem.position)
        shine.material.opacity = 0.42 + star.flash * 0.58
        shine.scale.setScalar((0.6 + star.flash * 1.3) * grown)
        const size = (1 - 0.62 * star.home) * grown
        gem.rotation.set(-0.8, goes ? star.spin : Math.sin(ms / 900) * 0.45, goes ? 0 : Math.sin(ms / 700) * 0.12)
        gem.scale.set(star.wide * size, star.tall * size, star.wide * size)
      })
    },
  }
}
/** A plump star with five points. */
function star() {
  const shape = new Shape()
  const points = Array.from({ length: 10 }, (_, i) => { const [a, r] = [(i * Math.PI) / 5, i % 2 ? 0.062 : 0.112]; return [Math.sin(a) * r, Math.cos(a) * r] as const })
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % 10]!
    const [px, py] = points[(i + 9) % 10]!
    const cut = i % 2 ? 0.25 : 0.34
    const [ax, ay, bx, by] = [x + (px - x) * cut, y + (py - y) * cut, x + (nx - x) * cut, y + (ny - y) * cut]
    if (i) shape.lineTo(ax, ay)
    else shape.moveTo(ax, ay)
    shape.quadraticCurveTo(x, y, bx, by)
  })
  shape.closePath()
  const form = new ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.026, bevelSize: 0.022, bevelSegments: 6, curveSegments: 6 })
  return form.translate(0, 0, -0.01)
}
