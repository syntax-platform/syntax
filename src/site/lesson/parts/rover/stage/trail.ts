// What the wheels leave behind: tracks pressed into the dust of the road, the shade under the rover, and dust in the air.
import {
  BufferAttribute, BufferGeometry, CustomBlending, DstColorFactor, Group, Mesh, PlaneGeometry, ShaderMaterial, SrcAlphaFactor, SrcColorFactor, Vector3, ZeroFactor, type Matrix4, type Scene, type Texture,
} from 'three'
import { APART, PUFF, type Print, type Ride } from '../ride'
import { AXLE, SIZE, TRACK } from '../path'
import { glowing } from '../../stage3d/kit'
import type { Globe } from './globe'
import { RISE } from './land'

/** Half the width of a tyre, in roads. */
const TYRE = 0.036
/** They only make the road under them lighter or darker, so what lies in the shade stays in the shade. */
const OVER = { transparent: true, depthWrite: false, polygonOffset: true, blending: CustomBlending } as const

export function trailOf(scene: Scene, globe: Globe, glow: Texture, look: { pale: string }) {
  const seen = { now: { value: 0 }, there: { value: 1 } }
  const tracks = new Mesh(new BufferGeometry(), new ShaderMaterial({
    ...OVER, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: seen, blendSrc: DstColorFactor, blendDst: SrcAlphaFactor,
    vertexShader: 'attribute vec3 mark; varying vec3 at; void main() { at = mark; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    // Lugs in the shape of an arrow: each groove has a side in the light and a side in the shade, between two soft edges.
    fragmentShader: `varying vec3 at; uniform float now, there;
      void main() {
        if (at.z > now) discard;
        float out1 = abs(at.x), lug = at.y * 21. - out1 * .8;
        float fine = 1. - smoothstep(.3, .8, fwidth(lug));
        float t = fract(lug);
        float lit = smoothstep(0., .16, t) * (1. - smoothstep(.16, .5, t)), dark = smoothstep(.45, .62, t) * (1. - smoothstep(.62, 1., t));
        float in1 = 1. - smoothstep(.72, .86, out1), edge = smoothstep(.7, .88, out1) * (1. - smoothstep(.88, 1., out1));
        float dust = .78 + .22 * sin(at.y * 9.) * sin(at.y * 3.7 + at.x);
        vec3 by = vec3(1.) + in1 * dust * vec3(.62, .3, .04) + in1 * fine * (lit * vec3(.42, .3, .2) - dark * .55) + edge * vec3(.6, .36, .14);
        by = mix(vec3(1.), by, there * (1. - smoothstep(.94, 1., out1)));
        gl_FragColor = vec4(by - .75, .75);
      }`,
  }))
  tracks.frustumCulled = false
  tracks.renderOrder = -2
  scene.add(tracks)

  // What stands on the road takes the light from it, most of all right under the tyres.
  const lifted = { value: 1 }
  const under = new Mesh(new PlaneGeometry(1.5, 1.7).rotateX(-Math.PI / 2), new ShaderMaterial({
    ...OVER, uniforms: { much: lifted }, polygonOffsetFactor: -3, polygonOffsetUnits: -3, blendSrc: ZeroFactor, blendDst: SrcColorFactor,
    vertexShader: 'varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 at; uniform float much;
      float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
      void main() {
        vec2 p = vec2(abs(at.x) - ${TRACK}, at.y);
        float wheel = min(min(box(p - vec2(0., ${AXLE}), vec2(.05, .07)), box(p, vec2(.05, .07))), box(p + vec2(0., ${AXLE}), vec2(.05, .07)));
        float body = box(at, vec2(.24, .36));
        gl_FragColor = vec4(mix(vec3(1.), vec3((1. - .62 * exp(-max(wheel, 0.) * 22.)) * (1. - .42 * (1. - smoothstep(-.12, .24, body)))), much), 1.);
      }`,
  }))
  under.renderOrder = -1
  const ground = new Group()
  ground.matrixAutoUpdate = false
  under.scale.setScalar(SIZE)
  ground.add(under)
  scene.add(ground)

  const puffs = Array.from({ length: 26 }, () => { const one = glowing(glow, look.pale); one.visible = false; scene.add(one); return one })
  let printed: Ride | null = null
  return {
    /** The shade under the rover, where it stands. It goes pale as the rover jumps. */
    under(stand: Matrix4, up: number) { ground.matrix.copy(stand); lifted.value = 1 - Math.min(1, up * 3.2) },
    /** What there is to see `at` a moment of a ride. `there` is how much of it is left, as it fades when the rover goes home. */
    show(ride: Ride | null, at: number, there: number) {
      if (ride && ride !== printed) {
        printed = ride
        tracks.geometry.dispose()
        tracks.geometry = ribbons(ride.prints, globe)
      }
      tracks.visible = !!ride && there > 0.01
      seen.now.value = Math.min(at, 1e9)
      seen.there.value = there
      let used = 0
      if (there) for (const { x, y, dx, dy, ms, size } of ride?.puffs ?? []) {
        const t = (at - ms) / (PUFF * 1.5)
        if (t < 0 || t > 1 || used >= puffs.length) continue
        const one = puffs[used++]!
        one.visible = true
        globe.at(x + dx * t * 1.4, y + dy * t * 1.4, 0.06 + t * 0.13, one.position)
        one.scale.setScalar((0.1 + 0.26 * Math.sqrt(t)) * (0.7 + size * 0.5))
        one.material.opacity = 0.55 * (1 - t) ** 1.5
      }
      for (; used < puffs.length; used++) puffs[used]!.visible = false
    },
  }
}

/** One ribbon for each wheel, from print to print. Every corner knows how far across and along it is, and when it was pressed. */
function ribbons(prints: readonly Print[], globe: Globe): BufferGeometry {
  const [places, marks, faces]: number[][] = [[], [], []]
  const at = new Vector3()
  for (const side of [-1, 1]) {
    let [was, along]: [Print | null, number] = [null, 0]
    for (const one of prints) {
      if (one.side !== side) continue
      const gone = was ? Math.hypot(one.x - was.x, one.y - was.y) : Infinity
      along += Math.min(gone, 1)
      const n = places!.length / 3
      for (const out of [-1, 1]) {
        globe.at(one.x + Math.cos(one.way) * out * TYRE, one.y - Math.sin(one.way) * out * TYRE, RISE + 0.0015, at)
        places!.push(at.x, at.y, at.z)
        marks!.push(out, along, one.ms)
      }
      if (gone < APART * 1.9) faces!.push(n - 2, n - 1, n, n, n - 1, n + 1)
      was = one
    }
  }
  const form = new BufferGeometry()
  form.setAttribute('position', new BufferAttribute(new Float32Array(places!), 3))
  form.setAttribute('mark', new BufferAttribute(new Float32Array(marks!), 3))
  form.setIndex(faces!)
  return form
}
